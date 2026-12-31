import type { CookieOptions, Request, Response } from "express";
import { z } from "zod";
import type { SessionDTO } from "../../shared/dataTransferObjects.ts";
import { env, isProd } from "../env.ts";
import { deriveKey, seal, unseal } from "../security/crypto.ts";

export const SESSION_COOKIE_NAME = "kp_session";

const SESSION_KEY = deriveKey(env.SESSION_SECRET, "kp-session-v1");

export const sessionSchema = z.object({
    userId: z.string(),
    username: z.string(),
    displayName: z.string(),
    tokenVersion: z.number().int(),
    permissions: z.array(z.string()),
    checkedAt: z.number().int(),
    expiresAt: z.number().int(),
});

export type SessionData = z.infer<typeof sessionSchema>;

const BASE_COOKIE_OPTIONS: CookieOptions = {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
};

export function buildSession(
    user: {
        id: string;
        username: string;
        displayName: string;
        tokenVersion: number;
    },
    permissions: string[],
    now = Date.now(),
): SessionData {
    return {
        userId: user.id,
        username: user.username,
        displayName: user.displayName,
        tokenVersion: user.tokenVersion,
        permissions,
        checkedAt: now,
        expiresAt: now + env.SESSION_TTL_SECONDS * 1000,
    };
}

export function toSessionDTO(session: SessionData): SessionDTO {
    return {
        userId: session.userId,
        username: session.username,
        displayName: session.displayName,
        permissions: session.permissions,
    };
}

export function readSessionCookie(req: Request): SessionData | null {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const token = cookies?.[SESSION_COOKIE_NAME];
    if (typeof token !== "string" || token.length === 0) {
        return null;
    }

    const plaintext = unseal(token, SESSION_KEY);
    if (!plaintext) return null;

    let raw: unknown;
    try {
        raw = JSON.parse(plaintext);
    } catch {
        return null;
    }

    const parsed = sessionSchema.safeParse(raw);
    if (!parsed.success) return null;
    if (parsed.data.expiresAt <= Date.now()) return null;

    return parsed.data;
}

export function setSessionCookie(res: Response, session: SessionData): void {
    const maxAge = Math.max(0, session.expiresAt - Date.now());
    const token = seal(JSON.stringify(session), SESSION_KEY);
    res.cookie(SESSION_COOKIE_NAME, token, {
        ...BASE_COOKIE_OPTIONS,
        maxAge,
    });
}

export function clearSessionCookie(res: Response): void {
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
}
import type { NextFunction, Request, Response } from "express";
import { getUserById, getUserPermissions } from "../api/users.ts";
import {
    clearSessionCookie,
    readSessionCookie,
    setSessionCookie,
    type SessionData,
} from "../auth/sessionCookie.ts";
import { env } from "../env.ts";

export async function requireSession(
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> {
    const session = readSessionCookie(req);
    if (!session) {
        clearSessionCookie(res);
        res.status(401).json({ error: "Authentication required" });
        return;
    }

    let activeSession: SessionData = session;
    const isStale =
        Date.now() - session.checkedAt >= env.SESSION_REFRESH_SECONDS * 1000;

    if (isStale) {
        const [userRes, permsRes] = await Promise.all([
            getUserById(session.userId, req.requestId),
            getUserPermissions(session.userId, req.requestId),
        ]);

        if (!userRes.ok) {
            if (userRes.error === "not-found") {
                req.logger.warn("Session rejected: user no longer exists", {
                    userId: session.userId,
                });
                clearSessionCookie(res);
                res.status(401).json({ error: "Authentication required" });
                return;
            }
            if (userRes.error === "unauthorized" || userRes.error === "forbidden") {
                req.logger.error("Session refresh misconfigured against Core API", {
                    userId: session.userId,
                    error: userRes.error,
                });
                res.status(503).json({ error: "Authentication service unavailable" });
                return;
            }
            req.logger.warn("Keeping unexpired session during Core API outage", {
                userId: session.userId,
                error: userRes.error,
            });
        } else if (
            userRes.value.disabledAt !== null ||
            userRes.value.tokenVersion !== session.tokenVersion
        ) {
            req.logger.warn("Session rejected: account disabled or token revoked", {
                userId: session.userId,
            });
            clearSessionCookie(res);
            res.status(401).json({ error: "Session expired" });
            return;
        } else if (!permsRes.ok) {
            if (permsRes.error === "not-found") {
                clearSessionCookie(res);
                res.status(401).json({ error: "Authentication required" });
                return;
            }
            if (permsRes.error === "unauthorized" || permsRes.error === "forbidden") {
                req.logger.error("Permission refresh misconfigured against Core API", {
                    userId: session.userId,
                    error: permsRes.error,
                });
                res.status(503).json({ error: "Authentication service unavailable" });
                return;
            }
            req.logger.warn("Keeping previous permissions during Core API outage", {
                userId: session.userId,
                error: permsRes.error,
            });
        } else {
            activeSession = {
                userId: userRes.value.id,
                username: userRes.value.username,
                displayName: userRes.value.displayName,
                tokenVersion: userRes.value.tokenVersion,
                permissions: permsRes.value,
                checkedAt: Date.now(),
                expiresAt: session.expiresAt,
            };
            setSessionCookie(res, activeSession);
        }
    }

    req.session = activeSession;
    req.logger = req.logger.child({ userId: activeSession.userId });
    next();
}

export function getSession(req: Request): SessionData {
    if (!req.session) {
        throw new Error("req.session is missing; mount requireSession on this route");
    }
    return req.session;
}
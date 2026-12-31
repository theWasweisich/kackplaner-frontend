import { Router } from "express";
import { z } from "zod";
import { Err } from "../../shared/results.ts";
import { verifyCredentials } from "../api/auth.ts";
import {
    buildSession,
    clearSessionCookie,
    readSessionCookie,
    setSessionCookie,
    toSessionDTO,
} from "../auth/sessionCookie.ts";
import { parseInput } from "../http/validation.ts";
import { jsonBody } from "../middlewares/jsonBody.ts";
import { getSession, requireSession } from "../middlewares/requireSession.ts";
import {
    clearAttempts,
    isRateLimited,
    recordFailedAttempt,
} from "../security/rateLimit.ts";

const loginSchema = z.object({
    username: z.string().trim().min(1, "Username is required").max(100),
    password: z.string().min(1, "Password is required").max(200),
});

export const authRouter = Router();

authRouter.post("/login", jsonBody, async (req, res) => {
    const body = parseInput(loginSchema, req.body, res);
    if (body instanceof Err) return;

    const username = body.value.username.toLowerCase();
    const throttleKey = `${req.ip ?? "unknown"}:${username}`;

    if (isRateLimited(throttleKey)) {
        req.logger.warn("Login blocked by rate limit", { username });
        res
            .status(429)
            .json({ error: "Too many login attempts. Try again later." });
        return;
    }

    const result = await verifyCredentials(
        username,
        body.value.password,
        req.requestId,
    );

    if (result instanceof Err) {
        if (result.error === "unauthorized") {
            recordFailedAttempt(throttleKey);
            req.logger.warn("Login failed: invalid credentials", { username });
            res.status(401).json({ error: "Invalid username or password" });
            return;
        }
        if (result.error === "forbidden") {
            // Assumes the BFF key holds auth:verify; backend returns 403 for disabled accounts.
            recordFailedAttempt(throttleKey);
            req.logger.warn("Login failed: account disabled", { username });
            res.status(403).json({ error: "Account is disabled" });
            return;
        }
        req.logger.error("Login failed: Core API unavailable", {
            error: result.error,
        });
        res.status(503).json({ error: "Authentication service unavailable" });
        return;
    }

    clearAttempts(throttleKey);

    const session = buildSession(result.value.user, result.value.permissions);
    setSessionCookie(res, session);

    req.logger = req.logger.child({ userId: session.userId });
    req.logger.info("User logged in", { username: session.username });

    res.json({ user: toSessionDTO(session) });
});

authRouter.post("/logout", (req, res) => {
    const existing = readSessionCookie(req);
    if (existing) {
        req.logger = req.logger.child({ userId: existing.userId });
        req.logger.info("User logged out");
    }
    clearSessionCookie(res);
    res.status(204).send();
});

authRouter.get("/me", requireSession, (req, res) => {
    res.json({ user: toSessionDTO(getSession(req)) });
});
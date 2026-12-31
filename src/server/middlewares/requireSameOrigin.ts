import type { NextFunction, Request, Response } from "express";
import { env } from "../env.ts";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function requireSameOrigin(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    if (SAFE_METHODS.has(req.method)) {
        next();
        return;
    }

    const origin = req.header("origin");
    if (!origin || origin !== env.PUBLIC_ORIGIN) {
        req.logger.warn("Blocked request with missing or mismatched Origin", {
            origin: origin ?? null,
        });
        res.status(403).json({ error: "Forbidden" });
        return;
    }

    next();
}
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger as rootLogger } from "../logging/logger.ts";

const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

export function requestLogging(
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    const incomingId = req.header("x-request-id")?.trim();
    const requestId =
        incomingId && SAFE_REQUEST_ID.test(incomingId) ? incomingId : randomUUID();

    // Capture path before sub-routers strip mount prefixes from req.path.
    const path = req.path;
    const start = process.hrtime.bigint();

    req.requestId = requestId;
    req.logger = rootLogger.child({
        requestId,
        method: req.method,
        path,
    });
    res.setHeader("x-request-id", requestId);

    res.on("finish", () => {
        const durationMs =
            Math.round((Number(process.hrtime.bigint() - start) / 1_000_000) * 100) /
            100;

        if (path === "/health" && res.statusCode < 400) {
            req.logger.debug("Request completed", {
                status: res.statusCode,
                durationMs,
            });
            return;
        }

        req.logger.info("Request completed", {
            status: res.statusCode,
            durationMs,
        });
    });

    next();
}
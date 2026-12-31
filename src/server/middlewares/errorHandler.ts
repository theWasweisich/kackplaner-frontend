import type { NextFunction, Request, Response } from "express";
import type { Logger } from "winston";
import { logger as rootLogger } from "../logging/logger.ts";

function isJsonSyntaxError(err: unknown): boolean {
    return err instanceof SyntaxError && "body" in err;
}

function isPayloadTooLarge(err: unknown): boolean {
    return (
        typeof err === "object" &&
        err !== null &&
        "type" in err &&
        (err as { type?: unknown }).type === "entity.too.large"
    );
}

export function errorHandler(
    err: unknown,
    req: Request,
    res: Response,
    next: NextFunction,
): void {
    const log = (req.logger as Logger | undefined) ?? rootLogger;

    if (res.headersSent) {
        log.error("Error occurred after headers were sent", { err });
        next(err);
        return;
    }

    if (isJsonSyntaxError(err)) {
        log.warn("Rejected malformed JSON body");
        res.status(400).json({ error: "Invalid JSON" });
        return;
    }

    if (isPayloadTooLarge(err)) {
        log.warn("Rejected oversized request body");
        res.status(413).json({ error: "Payload too large" });
        return;
    }

    log.error("Unhandled server error", { err });
    res.status(500).json({ error: "Internal Server Error" });
}
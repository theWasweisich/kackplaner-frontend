import type { z } from "zod";
import { Result } from "../../shared/results.ts";
import { env } from "../env.ts";
import { logger as rootLogger } from "../logging/logger.ts";
import type { CoreApiError } from "./errors.ts";

const REQUEST_TIMEOUT_MS = 10_000;

export interface RequestOptions {
    method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    actingUserId?: string;
    requestId?: string;
}

function mapStatusToError(status: number): CoreApiError {
    switch (status) {
        case 400:
            return "bad-request";
        case 401:
            return "unauthorized";
        case 403:
            return "forbidden";
        case 404:
            return "not-found";
        case 409:
            return "conflict";
        default:
            return "unavailable";
    }
}

export async function coreRequest(
    path: string,
    schema: null,
    options?: RequestOptions,
): Promise<Result<void, CoreApiError>>;
export async function coreRequest<T>(
    path: string,
    schema: z.ZodType<T>,
    options?: RequestOptions,
): Promise<Result<T, CoreApiError>>;
export async function coreRequest<T>(
    path: string,
    schema: z.ZodType<T> | null,
    options: RequestOptions = {},
): Promise<Result<T, CoreApiError>> {
    const method = options.method ?? "GET";
    const log = rootLogger.child({
        requestId: options.requestId,
        upstreamMethod: method,
        upstreamPath: path,
        actingUserId: options.actingUserId,
    });

    const headers: Record<string, string> = {
        "x-api-key": env.CORE_API_KEY,
    };
    if (options.actingUserId) {
        headers["x-acting-user-id"] = options.actingUserId;
    }
    if (options.requestId) {
        headers["x-request-id"] = options.requestId;
    }
    if (options.body !== undefined) {
        headers["content-type"] = "application/json";
    }

    let res: Response;
    try {
        res = await fetch(`${env.CORE_API_URL}${path}`, {
            method,
            headers,
            body: options.body === undefined ? undefined : JSON.stringify(options.body),
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
    } catch (err) {
        log.error("Core API request failed", { err });
        return Result.err("unavailable");
    }

    if (!res.ok) {
        log.warn("Core API returned non-OK status", { status: res.status });
        return Result.err(mapStatusToError(res.status));
    }

    if (schema === null) {
        return Result.ok(undefined as T);
    }

    if (res.status === 204) {
        log.error("Core API returned 204 for response expecting JSON");
        return Result.err("unavailable");
    }

    let json: unknown;
    try {
        json = await res.json();
    } catch (err) {
        log.error("Core API returned invalid JSON", {
            status: res.status,
            err,
        });
        return Result.err("unavailable");
    }

    const parsed = schema.safeParse(json);
    if (!parsed.success) {
        log.error("Core API response failed schema validation", {
            issues: parsed.error.issues,
        });
        return Result.err("unavailable");
    }

    return Result.ok(parsed.data);
}
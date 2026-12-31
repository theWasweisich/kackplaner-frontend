import type {Result} from "@shared/results.ts";

const REQUEST_TIMEOUT_MS = 10_000;

export type ApiErrorCode =
    | "bad-request"
    | "unauthorized"
    | "forbidden"
    | "not-found"
    | "conflict"
    | "payload-too-large"
    | "rate-limited"
    | "unavailable"
    | "server-error"
    | "invalid-response"
    | "network-error"
    | "timeout"
    | "aborted"
    | "unexpected";

export interface ApiIssue {
    path: string;
    message: string;
}

export interface ApiError {
    code: ApiErrorCode;
    status: number | null;
    message: string;
    issues?: ApiIssue[];
}

export interface RequestOptions {
    method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
    body?: unknown;
    signal?: AbortSignal;
}

const FALLBACK_MESSAGES: Record<ApiErrorCode, string> = {
    "bad-request": "Invalid request.",
    unauthorized: "Authentication required.",
    forbidden: "You do not have permission to perform this action.",
    "not-found": "The requested resource was not found.",
    conflict: "This request conflicts with existing data.",
    "payload-too-large": "The request payload is too large.",
    "rate-limited": "Too many attempts. Please try again later.",
    unavailable: "The service is temporarily unavailable.",
    "server-error": "Something went wrong on the server.",
    "invalid-response": "Received an unexpected response from the server.",
    "network-error": "Could not reach the server. Check your connection.",
    timeout: "The request timed out. Please try again.",
    aborted: "The request was cancelled.",
    unexpected: "An unexpected error occurred.",
};

export function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mapStatusToCode(status: number): ApiErrorCode {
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
        case 413:
            return "payload-too-large";
        case  429:
            return "rate-limited";
        case 503:
            return "unavailable";
        default:
            return status >= 500 ? "server-error" : "unexpected";
    }
}

function parseIssues(value: unknown): ApiIssue[] | undefined {
    if (!Array.isArray(value)) return undefined;

    const issues: ApiIssue[] = [];
    for (const item of value) {
        if (
            isRecord(item) &&
            typeof item.path === "string" &&
            typeof item.message === "string"
        ) {
            issues.push({ path: item.path, message: item.message });
        }
    }

    return issues.length > 0 ? issues : undefined;
}

async function readErrorPayload(res: Response): Promise<ApiError> {
    const code = mapStatusToCode(res.status);
    let message = FALLBACK_MESSAGES[code];
    let issues: ApiIssue[] | undefined;

    try {
        const raw: unknown = await res.json();
        if (isRecord(raw)) {
            if (typeof raw.error === "string" && raw.error.trim().length > 0) {
                message = raw.error;
            }
            issues = parseIssues(raw.issues);
        }
    } catch {
        // Non-JSON or empty error body (e.g., proxy 502 page); keep fallback message.
    }

    return issues
        ? { code, status: res.status, message, issues }
        : { code, status: res.status, message };
}

function fail(code: ApiErrorCode, status: number | null = null): Result<never, ApiError> {
    return {
        ok: false,
        error: { code, status, message: FALLBACK_MESSAGES[code] },
    };
}

export async function bffRequest(
    path: string,
    isValid: null,
    options: RequestOptions,
): Promise<Result<void, ApiError>>;
export async function bffRequest<T>(
    path: string,
    isValid: (value: unknown) => value is T,
    options: RequestOptions,
): Promise<Result<T, ApiError>>;
export async function bffRequest<T>(
    path: string,
    isValid: ((value: unknown) => value is T) | null,
    options: RequestOptions,
): Promise<Result<T, ApiError>> {
    if (options.signal?.aborted) {
        return fail("aborted");
    }

    const controller = new AbortController();
    let timedOut = false;

    const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, REQUEST_TIMEOUT_MS);

    const onCallerAbort = () => {
        controller.abort();
    };
    options.signal?.addEventListener("abort", onCallerAbort, { once: true });

    const headers: Record<string, string> = {};
    if (isValid !== null) {
        headers.accept = "application/json";
    }
    if (options.body !== undefined) {
        headers["content-type"] = "application/json";
    }

    try {
        let res: Response;
        try {
            res = await fetch(path, {
                method: options.method ?? "GET",
                headers,
                body: options.body === undefined ? undefined : JSON.stringify(options.body),
                credentials: "same-origin",
                cache: "no-store",
                signal: controller.signal,
            });
        } catch {
            if (timedOut) return fail("timeout");
            if (options.signal?.aborted) return fail("aborted");
            return fail("network-error");
        }

        if (!res.ok) {
            return { ok: false, error: await readErrorPayload(res) };
        }

        if (isValid === null) {
            return { ok: true, value: undefined as T };
        }

        if (res.status === 204) {
            return fail("invalid-response", res.status);
        }

        let raw: unknown;
        try {
            raw = await res.json();
        } catch {
            if (timedOut) return fail("timeout");
            if (options.signal?.aborted) return fail("aborted");
            return fail("invalid-response", res.status);
        }

        if (!isValid(raw)) {
            return fail("invalid-response", res.status);
        }

        return { ok: true, value: raw };
    } finally {
        window.clearTimeout(timeoutId);
        options.signal?.removeEventListener("abort", onCallerAbort);
    }
}
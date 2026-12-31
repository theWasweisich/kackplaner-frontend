import type { Response } from "express";

export type CoreApiError =
    | "bad-request"
    | "unauthorized"
    | "forbidden"
    | "not-found"
    | "conflict"
    | "unavailable";

const DEFAULT_ERROR_MAP: Record<
    CoreApiError,
    { status: number; message: string }
> = {
    "bad-request": { status: 400, message: "Invalid request" },
    unauthorized: { status: 401, message: "Unauthorized" },
    forbidden: { status: 403, message: "Forbidden" },
    "not-found": { status: 404, message: "Resource not found" },
    conflict: { status: 409, message: "Conflict" },
    unavailable: { status: 503, message: "Backend service unavailable" },
};

export function sendCoreApiError(
    res: Response,
    error: CoreApiError,
    overrides?: Partial<Record<CoreApiError, string>>,
): void {
    const spec = DEFAULT_ERROR_MAP[error];
    res.status(spec.status).json({ error: overrides?.[error] ?? spec.message });
}
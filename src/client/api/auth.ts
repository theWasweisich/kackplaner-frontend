import type { SessionDTO } from "@shared/dataTransferObjects";
import {type ApiError, bffRequest, isRecord} from "./client";
import type {Result} from "@shared/results.ts";

export interface LoginInput {
    username: string;
    password: string;
}

export interface AuthUserResponse {
    user: SessionDTO;
}

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isSessionDTO(value: unknown): value is SessionDTO {
    return (
        isRecord(value) &&
        typeof value.userId === "string" &&
        typeof value.username === "string" &&
        typeof value.displayName === "string" &&
        isStringArray(value.permissions)
    );
}

function isAuthUserResponse(value: unknown): value is AuthUserResponse {
    return isRecord(value) && isSessionDTO(value.user);
}

export function login(
    input: LoginInput,
    signal?: AbortSignal,
): Promise<Result<AuthUserResponse, ApiError>> {
    return bffRequest("/api/auth/login", isAuthUserResponse, {
        method: "POST",
        body: input,
        signal,
    });
}

export function logout(signal?: AbortSignal): Promise<Result<void, ApiError>> {
    return bffRequest("/api/auth/logout", null, {
        method: "POST",
        signal,
    });
}

export function getCurrentUser(
    signal?: AbortSignal,
): Promise<Result<AuthUserResponse, ApiError>> {
    return bffRequest("/api/auth/me", isAuthUserResponse, { signal, method: "GET" });
}
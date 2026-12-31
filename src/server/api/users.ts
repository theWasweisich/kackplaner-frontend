import { z } from "zod";
import { Result } from "../../shared/results.ts";
import { coreRequest } from "./client.ts";
import type { CoreApiError } from "./errors.ts";

export const publicUserSchema = z.object({
    id: z.string(),
    username: z.string(),
    displayName: z.string(),
    tokenVersion: z.number().int(),
    disabledAt: z.string().nullable(),
});

export type PublicUser = z.infer<typeof publicUserSchema>;

const userResponseSchema = z.object({
    user: publicUserSchema,
});

const userPermissionsResponseSchema = z.object({
    permissions: z.array(z.string()),
});

export async function getUserById(
    userId: string,
    requestId?: string,
): Promise<Result<PublicUser, CoreApiError>> {
    const res = await coreRequest(
        `/api/v1/users/${encodeURIComponent(userId)}`,
        userResponseSchema,
        { requestId },
    );
    if (!res.ok) return res;
    return Result.ok(res.value.user);
}

export async function getUserPermissions(
    userId: string,
    requestId?: string,
): Promise<Result<string[], CoreApiError>> {
    const res = await coreRequest(
        `/api/v1/users/${encodeURIComponent(userId)}/permissions`,
        userPermissionsResponseSchema,
        { requestId },
    );
    if (!res.ok) return res;
    return Result.ok(res.value.permissions);
}
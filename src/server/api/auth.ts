import { z } from "zod";
import { coreRequest } from "./client.ts";
import { publicUserSchema } from "./users.ts";

const verifyResponseSchema = z.object({
    user: publicUserSchema,
    permissions: z.array(z.string()),
});

export function verifyCredentials(
    username: string,
    password: string,
    requestId?: string,
) {
    return coreRequest("/api/v1/auth/verify", verifyResponseSchema, {
        method: "POST",
        body: { username, password },
        requestId,
    });
}
import type { Response } from "express";
import { z } from "zod";
import { Result } from "../../shared/results.ts";

export const uuidSchema = z.uuid("Must be a valid UUID");

export const idParamSchema = z.object({
    id: uuidSchema,
});

export const isoDateTimeSchema = z.iso.datetime({ offset: true });

export function parseInput<T>(
    schema: z.ZodType<T>,
    input: unknown,
    res: Response,
): Result<T, "invalid-input"> {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
        res.status(400).json({
            error: "Invalid request input",
            issues: parsed.error.issues.map((issue) => ({
                path: issue.path.join("."),
                message: issue.message,
            })),
        });
        return Result.err("invalid-input");
    }
    return Result.ok(parsed.data);
}
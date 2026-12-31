import { z } from "zod";

function httpOriginSchema(name: string) {
    return z
        .url(`${name} must be a valid URL`)
        .refine(
            (value) => {
                try {
                    const url = new URL(value);
                    return (
                        (url.protocol === "http:" || url.protocol === "https:") &&
                            url.pathname === "/" &&
                            url.search === "" &&
                            url.hash === ""
                    );
                } catch {
                    return false;
                }
            }, `${name} must be in the format: (http:|https:)//[HOST][:[port]]`
        )
        .transform((value) => new URL(value).origin);
}

const envSchema = z.object({
    NODE_ENV: z
        .enum(["development", "test", "production"])
        .default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
        .enum(["error", "warn", "info", "http", "verbose", "debug", "silly"])
        .optional(),
    PUBLIC_ORIGIN: httpOriginSchema("PUBLIC_ORIGIN"),
    CORE_API_URL: httpOriginSchema("CORE_API_URL"),
    CORE_API_KEY: z.string().min(1, "CORE_API_KEY is required"),
    SESSION_SECRET: z
        .string()
        .min(32, "SESSION_SECRET must be at least 32 characters"),
    SESSION_TTL_SECONDS: z
        .coerce
        .number()
        .int()
        .min(300)
        .default(60 * 60 * 24 * 7),
    SESSION_REFRESH_SECONDS: z.coerce.number().int().min(10).default(60),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    console.error(
        JSON.stringify({
            level: "error",
            message: "Invalid environment variable(s)",
            issues: parsed.error.issues,
        }),
    );
    process.exit(1);
}

export const env = parsed.data;
export const isDev = env.NODE_ENV === "development";
export const isTest = env.NODE_ENV === "test";
export const isProd = env.NODE_ENV === "production";
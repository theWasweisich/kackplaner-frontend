import winston from "winston";

const REDACTED = "[REDACTED]";

// Normalized to lowercase with "-" and "_" stripped.
const SENSITIVE_KEYS = new Set([
    "password",
    "currentpassword",
    "newpassword",
    "passwordhash",
    "apikey",
    "xapikey",
    "authorization",
    "cookie",
    "setcookie",
    "sessionsecret",
    "kpsession",
]);

function isSensitiveKey(key: string): boolean {
    return SENSITIVE_KEYS.has(key.toLowerCase().replace(/[-_]/g, ""));
}

function sanitizeValue(value: unknown, activePath: WeakSet<object>): unknown {
    if (value === null || typeof value !== "object") {
        return value;
    }

    if (
        value instanceof Date ||
        Buffer.isBuffer(value) ||
        value instanceof RegExp
    ) {
        return value;
    }

    if (activePath.has(value)) {
        return "[Circular]";
    }

    activePath.add(value);
    try {
        if (Array.isArray(value)) {
            return value.map((item) => sanitizeValue(item, activePath));
        }

        const sanitized: Record<string, unknown> =
            value instanceof Error
                ? {
                    name: value.name,
                    message: value.message,
                    stack: value.stack,
                    ...(value.cause !== undefined
                        ? { cause: sanitizeValue(value.cause, activePath) }
                        : {}),
                }
                : {};

        for (const [k, v] of Object.entries(value)) {
            sanitized[k] = isSensitiveKey(k) ? REDACTED : sanitizeValue(v, activePath);
        }

        return sanitized;
    } finally {
        activePath.delete(value);
    }
}

export const redactSensitive = winston.format((info) => {
    const activePath = new WeakSet<object>();

    for (const key of Object.keys(info)) {
        info[key] = isSensitiveKey(key)
            ? REDACTED
            : sanitizeValue(info[key], activePath);
    }

    const splatSymbol = Symbol.for("splat");
    const record = info as Record<PropertyKey, unknown>;
    if (splatSymbol in record) {
        delete record[splatSymbol];
    }

    return info;
});
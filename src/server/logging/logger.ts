import winston from "winston";
import { env, isDev, isTest } from "../env.ts";
import { redactSensitive } from "./logRedact.ts";

const devFormat = winston.format.combine(
    winston.format.colorize(),
    winston.format.printf(({ level, message, timestamp, ...meta }) => {
        const rest = Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : "";
        return `${String(timestamp)} ${level}: ${String(message)}${rest}`;
    }),
);

export const logger = winston.createLogger({
    level: env.LOG_LEVEL ?? (isDev ? "debug" : "info"),
    silent: isTest,
    defaultMeta: { service: "kackplaner-bff" },
    format: winston.format.combine(
        winston.format.errors({ stack: true }),
        winston.format.splat(),
        winston.format.timestamp(),
        redactSensitive(),
        isDev ? devFormat : winston.format.json(),
    ),
    transports: [
        new winston.transports.Console({
            stderrLevels: [],
        }),
    ],
});
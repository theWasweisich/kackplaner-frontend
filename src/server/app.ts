import { existsSync } from "node:fs";
import path from "node:path";
import cookieParser from "cookie-parser";
import express from "express";
import { isProd } from "./env.ts";
import { logger } from "./logging/logger.ts";
import { errorHandler } from "./middlewares/errorHandler.ts";
import { requestLogging } from "./middlewares/requestLogging.ts";
import { requireSameOrigin } from "./middlewares/requireSameOrigin.ts";
import { apiRouter } from "./routers/apiRouter.ts";

const CLIENT_DIST = path.resolve(import.meta.dirname, "../../dist/client");
const CLIENT_INDEX = path.join(CLIENT_DIST, "index.html");
const hasClientBuild = existsSync(CLIENT_INDEX);

if (isProd && !hasClientBuild) {
    logger.warn("Client build not found at startup", { CLIENT_INDEX });
}

export const app = express();

app.disable("x-powered-by");

if (isProd) {
    app.set("trust proxy", 1);
}

app.use(requestLogging);
app.use(cookieParser());

// Unauthenticated liveness probe for Docker / Cloud Run.
app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.use("/api", requireSameOrigin);
app.use("/api", apiRouter);
app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found" });
});

app.use(
    "/assets",
    express.static(path.join(CLIENT_DIST, "assets"), {
        immutable: true,
        maxAge: "1y",
    }),
);
app.use("/assets", (_req, res) => {
    res.status(404).end();
});

app.use(express.static(CLIENT_DIST, { index: false }));

app.get("/{*splat}", (_req, res) => {
    if (!hasClientBuild) {
        res.status(404).json({
            error: "Client build not found. Use Vite on :5173 or run npm run build.",
        });
        return;
    }

    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(CLIENT_INDEX);
});

app.use(errorHandler);
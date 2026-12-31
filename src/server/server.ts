import { env } from "./env.ts";
import { app } from "./app.ts";
import { logger } from "./logging/logger.ts";

const server = app.listen(env.PORT, () => {
    logger.info("BFF server listening", {
        port: env.PORT,
        env: env.NODE_ENV,
    });
});

function shutdown(signal: string): void {
    logger.info("Shutdown signal received", { signal });

    const forceTimer = setTimeout(() => {
        logger.error("Graceful shutdown timed out, forcing exit");
        process.exit(1);
    }, 10_000);
    forceTimer.unref();

    server.close((err) => {
        if (err) {
            logger.error("Error while closing HTTP server", { err });
            process.exit(1);
        }
        logger.info("BFF server closed");
        process.exit(0);
    });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
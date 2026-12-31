import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
    plugins: [react()],
    build: {
        outDir: "dist/client",
        emptyOutDir: true,
    },
    resolve: {
        alias: {
            "@": path.resolve(import.meta.dirname, "src/client"),
            "@shared": path.resolve(import.meta.dirname, "src/shared"),
        },
    },
    server: {
        port: 5173,
        proxy: {
            "/api": {
                target: "http://127.0.0.1:3000",
                changeOrigin: false,
            }
        }
    }
})
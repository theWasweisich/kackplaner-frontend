import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import tseslint from "typescript-eslint";
import {Linter} from "eslint";

const sharedRules: Linter.RulesRecord = {
    "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
    "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
    ],
    "no-console": "error",
};

export default defineConfig([
    globalIgnores(["dist/**", "node_modules/**", "coverage/**"]),

    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
        files: ["src/server/**/*.ts", "src/shared/**/*.ts"],
        languageOptions: {
            parserOptions: {
                project: "./tsconfig.server.json",
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: {
            ...sharedRules,
            "@typescript-eslint/no-misused-promises": [
                "error",
                { checksVoidReturn: { arguments: false } },
            ],
        },
    },

    {
        files: ["src/client/**/*.{ts,tsx}"],
        languageOptions: {
            parserOptions: {
                project: "./tsconfig.client.json",
                tsconfigRootDir: import.meta.dirname,
            },
        },
        rules: sharedRules,
    },

    {
        files: ["src/server/env.ts"],
        rules: {
            "no-console": "off",
        },
    },

    {
        files: ["*.config.{ts,mts,mjs,js}", "**/*.{js,mjs,cjs}"],
        extends: [tseslint.configs.disableTypeChecked],
    },
]);
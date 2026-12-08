import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

// the few globals the design scripts use (node + browser); no `globals` package needed
const r = (names) => Object.fromEntries(names.map((n) => [n, "readonly"]));
const NODE_BROWSER = r(["console", "process", "URL", "Buffer", "document", "window", "navigator", "fetch", "setTimeout", "clearTimeout", "performance", "requestAnimationFrame"]);

export default defineConfig([
  globalIgnores([
    "web/**",
    "functions/**",
    "node_modules/**",
    "test-results/**",
    "playwright-report/**",
    ".firebase/**",
    // legacy design scripts; only the bench export (and the film scripts) are linted, below
    "docs/design/**",
    "!docs/design/bench/",
    "!docs/design/bench/export-web*.mjs",
    "!docs/design/film/",
    "!docs/design/film/**",
  ]),
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { console: "readonly", process: "readonly", URL: "readonly" } },
  },
  {
    files: ["docs/design/bench/export-web*.mjs", "docs/design/film/**/*.mjs"],
    languageOptions: { globals: NODE_BROWSER },
  },
]);

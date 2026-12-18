import js from "@eslint/js";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

// the few globals the design scripts use (node + browser); no `globals` package needed
const r = (names) => Object.fromEntries(names.map((n) => [n, "readonly"]));
const NODE_BROWSER = r(["console", "process", "URL", "Buffer", "document", "window", "navigator", "fetch", "setTimeout", "clearTimeout", "performance", "requestAnimationFrame", "MessageChannel", "AbortSignal"]);

export default defineConfig([
  globalIgnores([
    "web/**",
    "functions/**",
    "node_modules/**",
    ".superpowers/**",
    ".claude/**",
    "test-results/**",
    "playwright-report/**",
    ".firebase/**",
    // legacy design scripts; only the bench export (and the film scripts) are linted, below
    // (flat config can't re-include files under an ignored directory, so list the legacy subpaths instead)
    "docs/design/{blender,door,looks,models,research,three}/**",
    "docs/design/*.{js,mjs,cjs,html}",
    "docs/design/bench/bench.mjs",
    "docs/design/film/out/**", // render output and scratch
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

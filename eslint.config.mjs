import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Project-specific ignores:
    "mobile/**",
    "public/**",
    "src/generated/**",
  ]),
  {
    // Existing test fixtures intentionally use dynamic mock shapes; keep the
    // application rules strict without making those fixtures the lint gate.
    files: ["tests/**/*.{js,jsx,ts,tsx}"],
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
  {
    // These helpers call React's `use` to unwrap async test fixtures.
    files: ["tests/e2e/helpers/auth.ts"],
    rules: {
      "react-hooks/rules-of-hooks": "off",
    },
  },
  {
    // This standalone Node script is CommonJS by design.
    files: ["tests/performance/lighthouse/run-lighthouse.js"],
    rules: {
      "@typescript-eslint/no-require-imports": "off",
    },
  },
  {
    // Next 16.5's React Compiler checks surface existing form-sync and hook
    // patterns. Keep them visible while avoiding a sudden lint gate failure;
    // new code should still resolve these patterns instead of adding more.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/refs": "warn",
    },
  },
]);

export default eslintConfig;

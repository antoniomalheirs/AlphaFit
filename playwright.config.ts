
import { defineConfig } from "@playwright/test";
import dotenv from "dotenv";

dotenv.config({ path: ".env.test" });

export default defineConfig({
  testDir: "./tests/e2e",
  use: {
    baseURL: "http://localhost:3004",
  },
  webServer: {
    command: "npm run build && npm run start:e2e",
    url: "http://localhost:3004",
    reuseExistingServer: false,
    env: {
      NODE_ENV: "production",
      E2E_SERVER: "true",
      ...(process.env.DATABASE_URL ? { DATABASE_URL: process.env.DATABASE_URL } : {}),
      FORCE_MEMORY_RATE_LIMIT: "true",
    },
    timeout: 180_000,
  },
  timeout: 25000, // 1 minute
  expect: {
    timeout: 10000, // 10 seconds
  },
  workers: 1, // Sequential execution for stability (register/login flows)
});



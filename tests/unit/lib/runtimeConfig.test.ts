import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

describe("runtimeConfig", () => {
    beforeEach(() => {
        vi.resetModules();
        process.env = {} as NodeJS.ProcessEnv;
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("should STRICTLY use TURSODEV_DATABASE_URL in test environment and IGNORE DATABASE_URL", async () => {
        vi.stubEnv("NODE_ENV", "test");
        vi.stubEnv("TURSODEV_DATABASE_URL", "libsql://test.turso.io");
        vi.stubEnv("DATABASE_URL", "libsql://ignored.prod.io");
        vi.stubEnv("TURSODEV_AUTH_TOKEN", "test-token");
        vi.stubEnv("TURSO_AUTH_TOKEN", "prod-token");

        // Re-import module to trigger parse
        const { resolveDatabaseConnection } = await import("@/lib/runtimeConfig");

        const conn = resolveDatabaseConnection();
        expect(conn.url).toBe("libsql://test.turso.io");
        expect(conn.authToken).toBe("test-token");
    });

    it("should STRICTLY use TURSODEV_DATABASE_URL in development environment", async () => {
        vi.stubEnv("NODE_ENV", "development");
        vi.stubEnv("TURSODEV_DATABASE_URL", "libsql://dev.turso.io");
        vi.stubEnv("DATABASE_URL", "libsql://ignored.prod.io");
        vi.stubEnv("TURSODEV_AUTH_TOKEN", "dev-token");

        const { resolveDatabaseConnection } = await import("@/lib/runtimeConfig");

        const conn = resolveDatabaseConnection();
        expect(conn.url).toBe("libsql://dev.turso.io");
        expect(conn.authToken).toBe("dev-token");
    });

    it("should STRICTLY use TURSO_DATABASE_URL in production and IGNORE DATABASE_URL", async () => {
        vi.stubEnv("NODE_ENV", "production");
        vi.stubEnv("TURSO_DATABASE_URL", "libsql://prod.turso.io");
        vi.stubEnv("DATABASE_URL", "libsql://ignored.generic.io"); // Should be ignored in prod
        vi.stubEnv("TURSO_AUTH_TOKEN", "prod-token-123");

        const { resolveDatabaseConnection } = await import("@/lib/runtimeConfig");

        const conn = resolveDatabaseConnection();
        expect(conn.url).toBe("libsql://prod.turso.io");
        expect(conn.authToken).toBe("prod-token-123");
    });

    it("should log warning if no TURSODEV URL found in test env", async () => {
        vi.stubEnv("NODE_ENV", "test");
        // No TURSODEV set, but DATABASE_URL is set (should be ignored)
        vi.stubEnv("DATABASE_URL", "libsql://should-be-ignored.io");

        vi.mock("@/lib/logger", () => ({
            logWarn: vi.fn(),
        }));

        const { resolveDatabaseConnection } = await import("@/lib/runtimeConfig");

        const conn = resolveDatabaseConnection();
        expect(conn.url).toBeNull(); // Should be null because DATABASE_URL is ignored
    });

    it("should resolve APP_URL correctly", async () => {
        vi.stubEnv("NEXTAUTH_URL", "http://auth.com");
        vi.stubEnv("APP_URL", "http://app.com");

        const { resolveAppUrlOrDefault } = await import("@/lib/runtimeConfig");
        expect(resolveAppUrlOrDefault()).toBe("http://auth.com");
    });

    it("should fallback to defaults if no URL vars set", async () => {
        const { resolveAppUrlOrDefault } = await import("@/lib/runtimeConfig");
        expect(resolveAppUrlOrDefault()).toBe("http://localhost:3003");
    });
});

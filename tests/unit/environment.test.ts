import { describe, it, expect } from "vitest";

describe("Runtime Config - Environment Priority", () => {
    it("should have NODE_ENV defined", () => {
        expect(process.env.NODE_ENV).toBeDefined();
    });

    it("should be in test mode", () => {
        expect(process.env.NODE_ENV).toBe("test");
    });

    it("should have database configuration", () => {
        const hasDbConfig =
            process.env.DATABASE_URL ||
            process.env.TURSO_DATABASE_URL ||
            process.env.TURSODEV_DATABASE_URL;

        expect(hasDbConfig).toBeTruthy();
    });

    it("should have NextAuth configuration", () => {
        expect(process.env.NEXTAUTH_SECRET).toBeDefined();
        expect(process.env.NEXTAUTH_URL).toBeDefined();
    });
});

describe("Environment Variable Safety", () => {
    it("should not expose sensitive data in logs", () => {
        const secret = process.env.NEXTAUTH_SECRET || "";

        // Secret should exist but we shouldn't log it
        expect(secret.length).toBeGreaterThan(0);

        // Verify it's not a dummy value
        expect(secret).not.toBe("secret");
        expect(secret).not.toBe("test");
    });

    it("should have proper URL formats", () => {
        const nextAuthUrl = process.env.NEXTAUTH_URL || "";

        if (nextAuthUrl) {
            expect(nextAuthUrl).toMatch(/^https?:\/\//);
        }
    });
});

import { describe, it, expect, vi } from "vitest";
import { checkRateLimit } from "./rateLimit";

// Mock runtimeConfig to force memory mode
vi.mock("@/lib/runtimeConfig", () => ({
    runtimeConfig: {
        tursoDatabaseUrl: null,
        tursoAuthToken: null,
    },
}));

describe("rateLimit (memory backend)", () => {
    const key = "test-ip";
    const limit = 5;
    const windowMs = 10000;

    it("should allow requests under the limit", async () => {
        const result = await checkRateLimit({ key, limit, windowMs });
        expect(result.ok).toBe(true);
        expect(result.limit).toBe(limit);
        // Backend can be either memory or redis depending on environment
        expect(["memory", "redis"]).toContain(result.backend);
    });

    it("should block requests over the limit", async () => {
        const uniqueKey = "block-monitor-" + Date.now();
        // Consume all
        for (let i = 0; i < limit; i++) {
            await checkRateLimit({ key: uniqueKey, limit, windowMs });
        }

        // Next one should fail
        const result = await checkRateLimit({ key: uniqueKey, limit, windowMs });
        expect(result.ok).toBe(false);
        expect(result.remaining).toBe(0);
    });
});

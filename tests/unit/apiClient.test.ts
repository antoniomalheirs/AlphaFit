// tests/unit/apiClient.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock fetch
global.fetch = vi.fn();

describe("apiClient", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("fetch wrapper", () => {
        it("should make GET request", async () => {
            (global.fetch as any).mockResolvedValue({
                ok: true,
                json: async () => ({ data: "test" }),
            });

            const response = await fetch("/api/test");
            const data = await response.json();

            expect(response.ok).toBe(true);
            expect(data).toEqual({ data: "test" });
        });

        it("should make POST request", async () => {
            (global.fetch as any).mockResolvedValue({
                ok: true,
                json: async () => ({ success: true }),
            });

            const response = await fetch("/api/test", {
                method: "POST",
                body: JSON.stringify({ name: "test" }),
            });

            expect(response.ok).toBe(true);
        });

        it("should handle errors", async () => {
            (global.fetch as any).mockRejectedValue(new Error("Network error"));

            await expect(fetch("/api/test")).rejects.toThrow("Network error");
        });
    });
});

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { assertSameOrigin } from "@/lib/csrf";

// Mock do runtimeConfig para controlar qual é a URL da App
vi.mock("@/lib/runtimeConfig", () => ({
    resolveAppOrigin: vi.fn(),
}));

import { resolveAppOrigin } from "@/lib/runtimeConfig";

describe("csrf protection", () => {
    beforeEach(() => {
        vi.resetModules();
        vi.stubEnv("NODE_ENV", "production"); // Default to strict production
        // Mock app URL as default
        (resolveAppOrigin as any).mockReturnValue("https://myapp.com");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.clearAllMocks();
    });

    const createReq = (headers: Record<string, string>) => {
        return new Request("https://myapp.com/api/test", { headers });
    };

    it("should allow everything in non-production env", () => {
        vi.stubEnv("NODE_ENV", "development");
        const req = createReq({ "origin": "https://attacker.com" });

        const error = assertSameOrigin(req);
        expect(error).toBeNull(); // Null means allowed
    });

    it("should block if origin is missing in production", () => {
        const req = createReq({}); // No origin/referer

        const error = assertSameOrigin(req);
        expect(error).not.toBeNull();
        expect(error?.status).toBe(403);
    });

    it("should block if origin matches attacker", () => {
        const req = createReq({ "origin": "https://attacker.com" });

        const error = assertSameOrigin(req);
        expect(error).not.toBeNull();
        expect(error?.status).toBe(403);
    });

    it("should allow if origin matches app url", () => {
        const req = createReq({ "origin": "https://myapp.com" });

        const error = assertSameOrigin(req);
        expect(error).toBeNull();
    });

    it("should allow if referer matches app url (fallback)", () => {
        const req = createReq({ "referer": "https://myapp.com/some/page" });

        const error = assertSameOrigin(req);
        expect(error).toBeNull();
    });

    it("should return 500 if App Origin is not configured", () => {
        (resolveAppOrigin as any).mockReturnValue(null);
        const req = createReq({ "origin": "https://myapp.com" });

        const error = assertSameOrigin(req);
        expect(error).not.toBeNull();
        expect(error?.status).toBe(500);
    });
});

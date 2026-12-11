import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/register/route";
import { prisma } from "@/lib/prisma";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as passwordPolicy from "@/lib/passwordPolicy";

// Mocks
vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        user: { findUnique: vi.fn(), create: vi.fn() },
    },
}));
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/lib/passwordPolicy");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));
vi.mock("@/lib/telemetry", () => ({
    startApiSpan: vi.fn(() => ({ end: vi.fn() })),
}));
vi.mock("@/lib/logger", () => ({
    logInfo: vi.fn(),
    logError: vi.fn(),
    logWarn: vi.fn(),
}));

describe("API: /api/register", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        // Default mocks
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
        (passwordPolicy.validatePasswordStrength as any).mockReturnValue({ valid: true });
    });

    const createReq = (body: any) =>
        new Request("http://localhost/api/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });

    it("should create user successfully", async () => {
        (prisma.user.findUnique as any).mockResolvedValue(null);
        (prisma.user.create as any).mockResolvedValue({ id: "new-user-123" });

        const req = createReq({
            name: "Test User",
            email: "new@example.com",
            password: "StrongPass123!",
        });

        const res = await POST(req);
        expect(res.status).toBe(201);

        const json = await res.json();
        expect(json.data.userId).toBe("new-user-123");
    });

    it("should return 409 if email already exists", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({ id: "existing" });

        const req = createReq({
            email: "existing@example.com",
            password: "StrongPass123!",
        });

        const res = await POST(req);
        expect(res.status).toBe(409);

        const json = await res.json();
        expect(json.error.code).toBe("email_exists");
    });

    it("should return 400 if password is weak", async () => {
        (prisma.user.findUnique as any).mockResolvedValue(null);
        (passwordPolicy.validatePasswordStrength as any).mockReturnValue({
            valid: false,
            reasons: ["too_short"],
        });

        const req = createReq({
            email: "test@example.com",
            password: "123",
        });

        const res = await POST(req);
        expect(res.status).toBe(400);

        const json = await res.json();
        expect(json.error.code).toBe("weak_password");
    });

    it("should return 429 if rate limited", async () => {
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: false });

        const req = createReq({
            email: "test@example.com",
            password: "StrongPass123!",
        });

        const res = await POST(req);
        expect(res.status).toBe(429);
    });
});

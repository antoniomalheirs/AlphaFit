import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/auth/password/reset/route";
import { prisma } from "@/lib/prisma";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as password from "@/lib/password";

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        passwordResetToken: { findUnique: vi.fn(), delete: vi.fn() },
        user: { update: vi.fn() },
        userSession: { updateMany: vi.fn() },
        $transaction: vi.fn((ops) => Promise.resolve(ops)),
    },
}));
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/lib/password");
vi.mock("@/lib/api-utils", () => ({
    parseBody: vi.fn(async (req) => {
        const body = await req.json();
        return { data: body, errorResponse: null };
    }),
}));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn(), logWarn: vi.fn(), flushLogs: vi.fn() }));

describe("API: /api/auth/password/reset", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    it("should return 200 even if token invalid (anti-enumeration)", async () => {
        (prisma.passwordResetToken.findUnique as any).mockResolvedValue(null);

        const req = new Request("http://localhost/api/auth/password/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: "invalid-token", newPassword: "NewPass123!" }),
        });

        const res = await POST(req as any);
        expect(res.status).toBe(200); // Anti-enumeration always 200
    });

    it("should reset password if token valid", async () => {
        (prisma.passwordResetToken.findUnique as any).mockResolvedValue({
            userId: "u-1",
            expiresAt: new Date(Date.now() + 60000),
            user: { id: "u-1" },
        });
        (password.hashPassword as any).mockResolvedValue("new-hash");
        (prisma.$transaction as any).mockResolvedValue([]);

        const req = new Request("http://localhost/api/auth/password/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: "valid-token", newPassword: "NewPass123!" }),
        });

        const res = await POST(req as any);
        expect(res.status).toBe(204); // Password changed
    });

    it("should return 429 if rate limited", async () => {
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: false });

        const req = new Request("http://localhost/api/auth/password/reset", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token: "t", newPassword: "StrongPass123!" }),
        });

        const res = await POST(req as any);
        expect(res.status).toBe(429);
    });
});

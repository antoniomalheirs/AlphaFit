import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/auth/password/forgot/route";
import { prisma } from "@/lib/prisma";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as mailer from "@/lib/mailer";

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        user: { findUnique: vi.fn() },
        passwordResetToken: { create: vi.fn() },
    },
}));
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/lib/mailer");
vi.mock("@/lib/api-utils", () => ({
    parseBody: vi.fn(async (req) => {
        const body = await req.json();
        return { data: body, errorResponse: null };
    }),
}));
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn(), logWarn: vi.fn() }));
vi.mock("@/lib/runtimeConfig", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...(actual as any),
        getBaseUrl: vi.fn(() => "http://localhost"),
    };
});

describe("API: /api/auth/password/forgot", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    it("should return 200 even if user not found (anti-enumeration)", async () => {
        (prisma.user.findUnique as any).mockResolvedValue(null);

        const req = new Request("http://localhost/api/auth/password/forgot", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "unknown@example.com" }),
        });

        const res = await POST(req as any);
        expect(res.status).toBe(200);
    });

    it("should send email if user exists", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({ id: "u-1", email: "test@example.com" });
        (prisma.passwordResetToken.create as any).mockResolvedValue({});
        (mailer.sendMail as any).mockResolvedValue(undefined);

        const req = new Request("http://localhost/api/auth/password/forgot", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "test@example.com" }),
        });

        const res = await POST(req as any);
        expect(res.status).toBe(200);
        expect(mailer.sendMail).toHaveBeenCalled();
    });

    it("should return 429 if rate limited", async () => {
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: false });

        const req = new Request("http://localhost/api/auth/password/forgot", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "t@e.com" }),
        });

        const res = await POST(req as any);
        expect(res.status).toBe(429);
    });
});

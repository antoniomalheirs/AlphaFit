import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/me/password/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as passwordPolicy from "@/lib/passwordPolicy";
import bcrypt from "bcrypt";

vi.mock("@/lib/prisma", () => {
    let mockPrisma: any;
    mockPrisma = {
        user: { findUnique: vi.fn(), update: vi.fn() },
        userSession: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        $transaction: vi.fn((callback: (tx: any) => unknown) => callback(mockPrisma)),
    };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/lib/passwordPolicy");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));
vi.mock("@/lib/telemetry", () => ({ startApiSpan: vi.fn(() => ({ end: vi.fn() })) }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn(), flushLogs: vi.fn() }));
vi.mock("bcrypt", () => ({
    default: { compare: vi.fn(), hash: vi.fn() },
}));

describe("API: /api/me/password", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "u-1" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
        (passwordPolicy.validatePassword as any).mockReturnValue({ ok: true });
    });

    it("should change password successfully", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({ id: "u-1", passwordHash: "hash" });
        (bcrypt.compare as any).mockResolvedValue(true);
        (bcrypt.hash as any).mockResolvedValue("new-hash");
        (prisma.user.update as any).mockResolvedValue({});

        const req = new Request("http://localhost/api/me/password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ currentPassword: "old123", newPassword: "NewStrong123!" }),
        });

        const res = await POST(req);
        expect(res.status).toBe(204);
    });

    it("should return 400 if current password wrong", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({ id: "u-1", passwordHash: "hash" });
        (bcrypt.compare as any).mockResolvedValue(false);

        const req = new Request("http://localhost/api/me/password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ currentPassword: "wrong", newPassword: "NewStrong123!" }),
        });

        const res = await POST(req);
        expect(res.status).toBe(400);
        const json = await res.json();
        expect(json.error.code).toBe("INVALID_PASSWORD");
    });

    it("should return 400 if new password weak", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({ id: "u-1", passwordHash: "hash" });
        (bcrypt.compare as any).mockResolvedValue(true);
        (passwordPolicy.validatePassword as any).mockReturnValue({ ok: false, reasons: ["too_weak"] });

        const req = new Request("http://localhost/api/me/password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ currentPassword: "oldpass123", newPassword: "12345678" }), // 8 chars para passar Zod
        });

        const res = await POST(req);
        expect(res.status).toBe(400);
        const json = await res.json();
        expect(json.error.code).toBe("WEAK_PASSWORD");
    });
});

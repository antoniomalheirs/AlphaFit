import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/clients/[id]/send-login/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as email from "@/lib/email";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        client: { findFirst: vi.fn(), updateMany: vi.fn() },
        user: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn() },
        passwordResetToken: { deleteMany: vi.fn(), create: vi.fn() },
        $transaction: vi.fn((callback) => callback({
            user: { create: vi.fn().mockResolvedValue({ id: "new-user" }) },
            client: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        })),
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
vi.mock("@/lib/email");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));
vi.mock("@/lib/telemetry", () => ({ startApiSpan: vi.fn(() => ({ end: vi.fn() })) }));
vi.mock("@/lib/runtimeConfig", async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...(actual as any),
        resolveAppUrlOrDefault: vi.fn(() => "http://localhost"),
    };
});

describe("API: /api/clients/[id]/send-login", () => {
    const ctx = { params: Promise.resolve({ id: "1" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "p-1", role: "PROVIDER", email: "provider@e.com" },
            session: { user: { name: "Provider" } },
        });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    it("should send login email successfully", async () => {
        (prisma.client.findFirst as any).mockResolvedValue({ id: 1, ownerId: "p-1", name: "Client", email: "c@e.com", authUserId: null });
        (prisma.user.findFirst as any).mockResolvedValue(null);
        (prisma.client.updateMany as any).mockResolvedValue({ count: 1 });
        (prisma.passwordResetToken.deleteMany as any).mockResolvedValue({});
        (prisma.passwordResetToken.create as any).mockResolvedValue({});
        (email.sendClientWelcomeEmail as any).mockResolvedValue(undefined);

        const req = new Request("http://localhost/api/clients/1/send-login", { method: "POST" });
        const res = await POST(req, ctx);

        expect(res.status).toBe(200);
        expect(email.sendClientWelcomeEmail).toHaveBeenCalled();
    });

    it("should return 400 if client has no email", async () => {
        (prisma.client.findFirst as any).mockResolvedValue({ id: 1, ownerId: "p-1", name: "Client", email: null, authUserId: null });

        const req = new Request("http://localhost/api/clients/1/send-login", { method: "POST" });
        const res = await POST(req, ctx);

        expect(res.status).toBe(400);
    });

    it("should return 404 if not owner", async () => {
        (prisma.client.findFirst as any).mockResolvedValueOnce(null);

        const req = new Request("http://localhost/api/clients/1/send-login", { method: "POST" });
        const res = await POST(req, ctx);

        expect(res.status).toBe(404);
    });
});

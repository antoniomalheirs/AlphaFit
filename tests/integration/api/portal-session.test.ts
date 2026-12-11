import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/portal_session/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as stripeLib from "@/lib/stripe";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = { user: { findUnique: vi.fn() } };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/stripe", () => ({
    stripe: {
        billingPortal: { sessions: { create: vi.fn() } },
    },
}));

describe("API: /api/portal_session", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "u-1", role: "PROVIDER" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        process.env.NEXTAUTH_URL = "http://localhost:3000";
    });

    it("should create billing portal session", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({
            id: "u-1",
            stripeCustomerId: "cus_123",
        });
        (stripeLib.stripe.billingPortal.sessions.create as any).mockResolvedValue({
            url: "https://billing.stripe.com/portal",
        });

        const req = new Request("http://localhost/api/portal_session", { method: "POST" });
        const res = await POST(req);

        expect(res.status).toBe(303); // Redirect
    });

    it("should return 500 if no Stripe customer", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({
            id: "u-1",
            stripeCustomerId: null,
        });

        const req = new Request("http://localhost/api/portal_session", { method: "POST" });
        const res = await POST(req);

        // API returns serverError (500) when stripeCustomerId is missing
        expect(res.status).toBe(500);
    });

    it("should return 404 if user not found", async () => {
        (prisma.user.findUnique as any).mockResolvedValue(null);

        const req = new Request("http://localhost/api/portal_session", { method: "POST" });
        const res = await POST(req);

        expect(res.status).toBe(404);
    });
});

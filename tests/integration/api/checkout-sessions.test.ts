import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/checkout_sessions/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as stripeLib from "@/lib/stripe";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = { user: { findUnique: vi.fn(), update: vi.fn() } };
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
        customers: { create: vi.fn() },
        subscriptions: { list: vi.fn().mockResolvedValue({ data: [] }) },
        checkout: { sessions: {
            create: vi.fn(),
            list: vi.fn().mockResolvedValue({ data: [] }),
        } },
    },
}));

describe("API: /api/checkout_sessions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "u-1", role: "PROVIDER" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        process.env.STRIPE_PRO_PRICE_ID = "price_test";
        process.env.NEXTAUTH_URL = "http://localhost:3000";
    });

    it("should create checkout session with existing customer", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({
            id: "u-1",
            email: "user@test.com",
            stripeCustomerId: "cus_existing",
        });
        (stripeLib.stripe.checkout.sessions.create as any).mockResolvedValue({
            url: "https://checkout.stripe.com/session123",
        });

        const req = new Request("http://localhost/api/checkout_sessions", { method: "POST" });
        const res = await POST(req);

        expect(res.status).toBe(303); // Redirect
        expect(stripeLib.stripe.customers.create).not.toHaveBeenCalled();
    });

    it("should create Stripe customer if missing", async () => {
        (prisma.user.findUnique as any).mockResolvedValue({
            id: "u-1",
            email: "new@test.com",
            stripeCustomerId: null,
        });
        (stripeLib.stripe.customers.create as any).mockResolvedValue({ id: "cus_new" });
        (prisma.user.update as any).mockResolvedValue({});
        (stripeLib.stripe.checkout.sessions.create as any).mockResolvedValue({
            url: "https://checkout.stripe.com/new",
        });

        const req = new Request("http://localhost/api/checkout_sessions", { method: "POST" });
        const res = await POST(req);

        expect(res.status).toBe(303);
        expect(stripeLib.stripe.customers.create).toHaveBeenCalled();
        expect(prisma.user.update).toHaveBeenCalled();
    });

    it("should return 404 if user not found", async () => {
        (prisma.user.findUnique as any).mockResolvedValue(null);

        const req = new Request("http://localhost/api/checkout_sessions", { method: "POST" });
        const res = await POST(req);

        expect(res.status).toBe(404);
    });
});

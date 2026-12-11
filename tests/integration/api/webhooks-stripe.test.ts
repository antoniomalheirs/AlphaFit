import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/webhooks/stripe/route";
import { prisma } from "@/lib/prisma";
import * as stripeLib from "@/lib/stripe";

// Mock next/headers
vi.mock("next/headers", () => ({
    headers: vi.fn(() => Promise.resolve({
        get: vi.fn((key: string) => key === "Stripe-Signature" ? "valid-sig" : null),
    })),
}));

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: (() => {
        const tx = {
            user: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
            stripeWebhookEvent: { create: vi.fn(), update: vi.fn() },
        };
        return {
            user: tx.user,
            stripeWebhookEvent: { findUnique: vi.fn().mockResolvedValue(null), ...tx.stripeWebhookEvent },
            $transaction: vi.fn((callback: (db: typeof tx) => unknown) => callback(tx)),
        };
    })(),
}));

vi.mock("@/lib/stripe", () => ({
    stripe: {
        webhooks: { constructEvent: vi.fn() },
        subscriptions: { retrieve: vi.fn() },
    },
}));

describe("API: /api/webhooks/stripe", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.STRIPE_WEBHOOK_SECRET = "test-secret";
    });

    it("should activate PRO on checkout.session.completed", async () => {
        (stripeLib.stripe.webhooks.constructEvent as any).mockReturnValue({
            id: "evt_checkout",
            type: "checkout.session.completed",
            data: {
                object: {
                    subscription: "sub_123",
                    customer: "cus_456",
                },
            },
        });
        (stripeLib.stripe.subscriptions.retrieve as any).mockResolvedValue({
            id: "sub_123", customer: "cus_456", status: "active", cancel_at: null,
        });

        const req = new Request("http://localhost/api/webhooks/stripe", {
            method: "POST",
            body: "{}",
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect(prisma.$transaction).toHaveBeenCalled();
        expect((prisma as any).user.updateMany).toHaveBeenCalledWith({
            where: { stripeCustomerId: "cus_456", OR: [{ stripeSubscriptionId: null }, { stripeSubscriptionId: "sub_123" }] },
            data: { isPro: true, stripeSubscriptionId: "sub_123", stripeCancelAt: null },
        });
    });

    it("should update cancel date on subscription.updated", async () => {
        const cancelTimestamp = Math.floor(Date.now() / 1000) + 86400; // +1 day
        (stripeLib.stripe.webhooks.constructEvent as any).mockReturnValue({
            id: "evt_updated",
            type: "customer.subscription.updated",
            data: {
                object: {
                    id: "sub_789",
                    customer: "cus_789",
                    cancel_at: cancelTimestamp,
                },
            },
        });
        (stripeLib.stripe.subscriptions.retrieve as any).mockResolvedValue({
            id: "sub_789", customer: "cus_789", status: "active", cancel_at: cancelTimestamp,
        });

        const req = new Request("http://localhost/api/webhooks/stripe", {
            method: "POST",
            body: "{}",
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect((prisma as any).user.updateMany).toHaveBeenCalledWith({
            where: { stripeCustomerId: "cus_789", OR: [{ stripeSubscriptionId: "sub_789" }, { stripeSubscriptionId: null }] },
            data: { isPro: true, stripeSubscriptionId: "sub_789", stripeCancelAt: expect.any(Date) },
        });
    });

    it("should deactivate PRO on subscription.deleted", async () => {
        (stripeLib.stripe.webhooks.constructEvent as any).mockReturnValue({
            id: "evt_deleted",
            type: "customer.subscription.deleted",
            data: {
                object: { id: "sub_999", customer: "cus_999" },
            },
        });

        const req = new Request("http://localhost/api/webhooks/stripe", {
            method: "POST",
            body: "{}",
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        expect((prisma as any).user.updateMany).toHaveBeenCalledWith({
            where: { stripeCustomerId: "cus_999", stripeSubscriptionId: "sub_999" },
            data: { isPro: false, stripeSubscriptionId: null, stripeCancelAt: null },
        });
    });

    it("should return 400 on invalid signature", async () => {
        (stripeLib.stripe.webhooks.constructEvent as any).mockImplementation(() => {
            throw new Error("Invalid signature");
        });

        const req = new Request("http://localhost/api/webhooks/stripe", {
            method: "POST",
            body: "{}",
        });

        const res = await POST(req);
        expect(res.status).toBe(400);
    });
});

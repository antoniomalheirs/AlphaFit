import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/feedback/thread/[id]/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as feedbackService from "@/features/feedback/server/feedbackService";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = { feedbackThread: { findUnique: vi.fn() } };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/features/feedback/server/feedbackService");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/feedback/thread/[id]", () => {
    const ctx = { params: Promise.resolve({ id: "30" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "p-1", role: "PROVIDER" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    describe("GET", () => {
        it("should return thread with messages", async () => {
            (prisma.feedbackThread.findUnique as any).mockResolvedValue({ trainerId: "p-1" });
            (feedbackService.getFeedbackThreadWithMessages as any).mockResolvedValue({ id: 30, messages: [] });

            const req = new Request("http://localhost/api/feedback/thread/30");
            const res = await GET(req, ctx);
            expect(res.status).toBe(200);
        });
    });

    describe("POST", () => {
        it("should create message in thread", async () => {
            (prisma.feedbackThread.findUnique as any).mockResolvedValue({ trainerId: "p-1" });
            (feedbackService.createFeedbackMessage as any).mockResolvedValue({ id: 200 });

            const req = new Request("http://localhost/api/feedback/thread/30", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content: "Test message" }),
            });
            const res = await POST(req, ctx);
            expect(res.status).toBe(200);
        });

        it("should return 429 if rate limited", async () => {
            (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: false });

            const req = new Request("http://localhost/api/feedback/thread/30", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content: "Spam" }),
            });
            const res = await POST(req, ctx);
            expect(res.status).toBe(429);
        });
    });
});

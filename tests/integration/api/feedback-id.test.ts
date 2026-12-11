import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/feedback/[id]/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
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
vi.mock("@/features/feedback/server/feedbackService");

describe("API: /api/feedback/[id]", () => {
    const ctx = { params: Promise.resolve({ id: "50" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "p-1", role: "PROVIDER" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
    });

    describe("GET", () => {
        it("should return thread with messages", async () => {
            (prisma.feedbackThread.findUnique as any).mockResolvedValue({
                trainerId: "p-1",
                client: { ownerId: "p-1" },
            });
            (feedbackService.getFeedbackThreadWithMessages as any).mockResolvedValue({ id: 50, messages: [] });

            const req = new Request("http://localhost/api/feedback/50");
            const res = await GET(req, ctx);
            expect(res.status).toBe(200);
        });

        it("should return 404 if thread not found", async () => {
            (prisma.feedbackThread.findUnique as any).mockResolvedValue(null);
            (feedbackService.getFeedbackThreadWithMessages as any).mockResolvedValue(null);

            const req = new Request("http://localhost/api/feedback/999");
            const res = await GET(req, { params: Promise.resolve({ id: "999" }) });
            expect(res.status).toBe(404);
        });
    });

    describe("POST", () => {
        it("should create message", async () => {
            (prisma.feedbackThread.findUnique as any).mockResolvedValue({
                trainerId: "p-1",
                client: { ownerId: "p-1" },
            });
            (feedbackService.createFeedbackMessage as any).mockResolvedValue({ id: 100 });

            const req = new Request("http://localhost/api/feedback/50", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ content: "Hello" }),
            });
            const res = await POST(req, ctx);
            expect(res.status).toBe(200);
        });
    });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/feedback/thread/route";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as feedbackService from "@/features/feedback/server/feedbackService";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/features/feedback/server/feedbackService");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/feedback/thread", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "p-1", role: "PROVIDER" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
        (prisma.client.findUnique as any).mockResolvedValue({ id: 1, ownerId: "p-1", authUserId: "c-1" });
        (prisma.clientTask.findUnique as any).mockResolvedValue({ id: 10, clientId: 1, ownerId: "p-1" });
    });

    it("should upsert feedback thread", async () => {
        (feedbackService.upsertFeedbackThread as any).mockResolvedValue({ id: 100 });

        const req = new Request("http://localhost/api/feedback/thread", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clientId: 1, trainerId: "p-1", clientTaskId: 10 }),
        });

        const res = await POST(req);
        expect(res.status).toBe(200);
        const json = await res.json();
        expect(json.data.id).toBe(100);
    });

    it("should return 403 if trainerId doesn't match user", async () => {
        const req = new Request("http://localhost/api/feedback/thread", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clientId: 1, trainerId: "other", clientTaskId: 10 }),
        });

        const res = await POST(req);
        expect(res.status).toBe(403);
    });
});

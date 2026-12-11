import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/client-tasks/[id]/day-done/route";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as taskService from "@/features/tasks/server/clientTaskService";

vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/features/tasks/server/clientTaskService");
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));

describe("API: /api/client-tasks/[id]/day-done", () => {
    const ctx = { params: Promise.resolve({ id: "10" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "c-1", role: "CLIENT" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    it("should toggle day done", async () => {
        (taskService.toggleTaskDayDone as any).mockResolvedValue({ task: { id: 10, dailyDone: {} }, changed: false, gamificationJobId: null });

        const req = new Request("http://localhost/api/client-tasks/10/day-done", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ day: "MONDAY", done: true }),
        });
        const res = await POST(req as any, ctx);
        expect(res.status).toBe(200);
    });

    it("should return 429 if rate limited", async () => {
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: false });

        const req = new Request("http://localhost/api/client-tasks/10/day-done", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ day: "MON", done: true }),
        });
        const res = await POST(req as any, ctx);
        expect(res.status).toBe(429);
    });
});

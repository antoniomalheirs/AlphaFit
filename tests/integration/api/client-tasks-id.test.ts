import { describe, it, expect, vi, beforeEach } from "vitest";
import { PUT, DELETE } from "@/app/api/client-tasks/[id]/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as rateLimit from "@/lib/rateLimit";
import * as taskService from "@/features/tasks/server/clientTaskService";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = { clientTask: { findFirst: vi.fn() } };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/api-utils", () => ({
    assertSameOrigin: vi.fn(() => null),
    parseBody: vi.fn(async (req) => {
        const body = await req.json();
        return { data: body, errorResponse: null };
    }),
}));
vi.mock("@/lib/rateLimit");
vi.mock("@/features/tasks/server/clientTaskService");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/client-tasks/[id]", () => {
    const ctx = { params: Promise.resolve({ id: "10" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "p-1", role: "PROVIDER" } });
        (prisma.clientTask.findFirst as any).mockResolvedValue({ id: 10 });
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    describe("PUT", () => {
        it("should update task", async () => {
            (taskService.updateClientTaskForOwner as any).mockResolvedValue({ id: 10, title: "Updated" });

            const req = new Request("http://localhost/api/client-tasks/10", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: "Updated" }),
            });
            const res = await PUT(req as any, ctx);
            expect(res.status).toBe(200);
        });

        it("should return 404 if not found", async () => {
            (taskService.updateClientTaskForOwner as any).mockRejectedValue(new Error("TASK_NOT_FOUND"));

            const req = new Request("http://localhost/api/client-tasks/999", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: "X" }),
            });
            const res = await PUT(req as any, { params: Promise.resolve({ id: "999" }) });
            expect(res.status).toBe(404);
        });
    });

    describe("DELETE", () => {
        it("should delete task", async () => {
            (taskService.deleteClientTaskForOwner as any).mockResolvedValue(undefined);

            const req = new Request("http://localhost/api/client-tasks/10", { method: "DELETE" });
            const res = await DELETE(req as any, ctx);
            expect(res.status).toBe(200);
        });
    });
});

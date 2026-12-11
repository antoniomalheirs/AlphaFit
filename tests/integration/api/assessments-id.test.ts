import { describe, it, expect, vi, beforeEach } from "vitest";
import { PUT, DELETE } from "@/app/api/clients/[id]/assessments/[assessmentId]/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";
import * as assessmentService from "@/features/assessments/server/assessmentService";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = { client: { findFirst: vi.fn() } };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/features/assessments/server/assessmentService");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/clients/[id]/assessments/[assessmentId]", () => {
    const ctx = { params: Promise.resolve({ id: "1", assessmentId: "50" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "p-1", role: "PROVIDER" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    describe("PUT", () => {
        it("should update assessment", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (assessmentService.updateClientAssessment as any).mockResolvedValue({ id: 50 });

            const req = new Request("http://localhost/api/clients/1/assessments/50", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ date: "2024-01-01" }),
            });
            const res = await PUT(req, ctx);
            expect(res.status).toBe(200);
        });

        it("should return 403 if not owner", async () => {
            (prisma.client.findFirst as any).mockResolvedValue(null);

            const req = new Request("http://localhost/api/clients/1/assessments/50", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ date: "2024-01-01" }),
            });
            const res = await PUT(req, ctx);
            expect(res.status).toBe(403);
        });
    });

    describe("DELETE", () => {
        it("should delete assessment", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (assessmentService.deleteClientAssessment as any).mockResolvedValue(undefined);

            const req = new Request("http://localhost/api/clients/1/assessments/50", { method: "DELETE" });
            const res = await DELETE(req, ctx);
            expect(res.status).toBe(204);
        });
    });
});

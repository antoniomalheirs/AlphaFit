import { describe, it, expect, vi, beforeEach } from "vitest";
import { PUT, DELETE } from "@/app/api/exercise-templates/[id]/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        exerciseTemplate: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn() },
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
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/exercise-templates/[id]", () => {
    const ctx = { params: Promise.resolve({ id: "10" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "p-1", role: "PROVIDER" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    describe("PUT", () => {
        it("should update owned template", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({ id: 10, ownerId: "p-1" });
            (prisma.exerciseTemplate.update as any).mockResolvedValue({ id: 10, name: "Updated" });

            const req = new Request("http://localhost/api/exercise-templates/10", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "Updated" }),
            });
            const res = await PUT(req, ctx);
            expect(res.status).toBe(200);
        });

        it("should return 403 if not owner", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({ id: 10, ownerId: "other" });

            const req = new Request("http://localhost/api/exercise-templates/10", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "X" }),
            });
            const res = await PUT(req, ctx);
            expect(res.status).toBe(403);
        });
    });

    describe("DELETE", () => {
        it("should delete owned template", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({ id: 10, ownerId: "p-1" });
            (prisma.exerciseTemplate.delete as any).mockResolvedValue({});

            const req = new Request("http://localhost/api/exercise-templates/10", { method: "DELETE" });
            const res = await DELETE(req, ctx);
            expect(res.status).toBe(204);
        });

        it("should return 404 if not found", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue(null);

            const req = new Request("http://localhost/api/exercise-templates/10", { method: "DELETE" });
            const res = await DELETE(req, ctx);
            expect(res.status).toBe(404);
        });
    });
});

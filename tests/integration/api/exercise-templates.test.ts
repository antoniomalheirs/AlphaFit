import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/exercise-templates/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        exerciseTemplate: { findMany: vi.fn(), create: vi.fn() },
    };
    return {
        prisma: mockPrisma,
        prismaBase: mockPrisma,
        CACHE_STRATEGIES: {
            PUBLIC_DATA: { ttl: 60, swr: 30 },
            USER_SESSION: { ttl: 15 },
            FREQUENT_LIST: { swr: 10 },
            NO_CACHE: undefined,
        },
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");
vi.mock("@/lib/rateLimit");
vi.mock("@/lib/audit", () => ({ recordAuditLog: vi.fn() }));

describe("API: /api/exercise-templates", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "provider-1", role: "PROVIDER" },
        });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    describe("GET", () => {
        it("should return own + public templates for PROVIDER", async () => {
            const templates = [{ id: 1, name: "Ex A", isPublic: true }];
            (prisma.exerciseTemplate.findMany as any).mockResolvedValue(templates);

            const req = new Request("http://localhost/api/exercise-templates");
            const res = await GET(req);

            expect(res.status).toBe(200);
            const json = await res.json();
            expect(json.data).toEqual(templates);

            // Check visibility filter
            expect(prisma.exerciseTemplate.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { AND: [{ OR: [{ ownerId: "provider-1" }, { isPublic: true }] }] },
                })
            );
        });
    });

    describe("POST", () => {
        it("should create exercise template", async () => {
            const created = { id: 10, name: "New Ex", primaryMuscle: "PEITO" };
            (prisma.exerciseTemplate.create as any).mockResolvedValue(created);

            const req = new Request("http://localhost/api/exercise-templates", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "New Ex", primaryMuscle: "PEITO" }),
            });

            const res = await POST(req);
            expect(res.status).toBe(201);

            const json = await res.json();
            expect(json.data.item.name).toBe("New Ex");
        });
    });
});

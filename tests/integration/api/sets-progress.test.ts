import { describe, it, expect, vi, beforeEach } from "vitest";
import { PUT } from "@/app/api/client-task-exercises/[id]/sets-progress/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";
import * as rateLimit from "@/lib/rateLimit";

vi.mock("@upstash/redis", () => ({
    Redis: { fromEnv: vi.fn(() => null) },
}));
vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        clientTaskExercise: { findUnique: vi.fn(), update: vi.fn() },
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
vi.mock("@/lib/audit", () => ({ logAudit: vi.fn() }));

describe("API: /api/client-task-exercises/[id]/sets-progress", () => {
    const ctx = { params: Promise.resolve({ id: "100" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "c-1", role: "CLIENT" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
        (rateLimit.checkRateLimit as any).mockResolvedValue({ ok: true });
        (rateLimit.buildRateLimitKey as any).mockReturnValue("key");
        (rateLimit.rateLimitHeaders as any).mockReturnValue({});
    });

    it("should update sets progress (new format)", async () => {
        (prisma.clientTaskExercise.findUnique as any).mockResolvedValue({
            id: 100,
            sets: 4,
            setsProgress: {},
            clientTask: { id: 10, client: { authUserId: "c-1" } },
        });
        (prisma.clientTaskExercise.update as any).mockResolvedValue({ id: 100, setsProgress: { THU: [true, true, false, false] } });

        const req = new Request("http://localhost/api/client-task-exercises/100/sets-progress", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dayOfWeek: "THU", setsDone: 2 }),
        });
        const res = await PUT(req as any, ctx);
        expect(res.status).toBe(200);
    });

    it("should update sets progress (legacy format)", async () => {
        (prisma.clientTaskExercise.findUnique as any).mockResolvedValue({
            id: 100,
            sets: 3,
            setsProgress: {},
            clientTask: { id: 10, client: { authUserId: "c-1" } },
        });
        (prisma.clientTaskExercise.update as any).mockResolvedValue({ id: 100 });

        const req = new Request("http://localhost/api/client-task-exercises/100/sets-progress", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ day: "MONDAY", setIndex: 0, done: true }),
        });
        const res = await PUT(req as any, ctx);
        expect(res.status).toBe(200);
    });

    it("should return 403 if not authorized", async () => {
        (prisma.clientTaskExercise.findUnique as any).mockResolvedValue({
            id: 100,
            sets: 3,
            clientTask: { id: 10, client: { authUserId: "other" } },
        });

        const req = new Request("http://localhost/api/client-task-exercises/100/sets-progress", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ dayOfWeek: "MON", setsDone: 1 }),
        });
        const res = await PUT(req as any, ctx);
        expect(res.status).toBe(403);
    });
});

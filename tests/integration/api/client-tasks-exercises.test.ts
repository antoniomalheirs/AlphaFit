import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST, DELETE } from "@/app/api/client-tasks/[id]/exercises/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";

vi.mock("@upstash/redis", () => ({
    Redis: { fromEnv: vi.fn(() => null) },
}));
vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        clientTask: { findUnique: vi.fn(), findFirst: vi.fn() },
        clientTaskExercise: { findMany: vi.fn(), findFirst: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
        exerciseTemplate: { findMany: vi.fn() },
    };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");

describe("API: /api/client-tasks/[id]/exercises", () => {
    const ctx = { params: Promise.resolve({ id: "10" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "p-1", role: "PROVIDER" } });
    });

    describe("GET", () => {
        it("should return exercises for task", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue({ id: 10, ownerId: "p-1", client: {} });
            (prisma.clientTaskExercise.findMany as any).mockResolvedValue([
                { id: 1, sets: 3, repsMin: 8, repsMax: 12 },
            ]);
            (prisma.exerciseTemplate.findMany as any).mockResolvedValue([]);

            const req = new Request("http://localhost/api/client-tasks/10/exercises");
            const res = await GET(req, ctx);

            expect(res.status).toBe(200);
            const json = await res.json();
            expect(json.data).toHaveLength(1);
        });

        it("should return 404 if task not found", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue(null);

            const req = new Request("http://localhost/api/client-tasks/999/exercises");
            const res = await GET(req, { params: Promise.resolve({ id: "999" }) });

            expect(res.status).toBe(404);
        });
    });

    describe("POST", () => {
        it("should create new exercise link", async () => {
            (prisma.clientTask.findFirst as any).mockResolvedValue({ id: 10 });
            (prisma.clientTaskExercise.findFirst as any).mockResolvedValue(null);
            (prisma.clientTaskExercise.create as any).mockResolvedValue({ id: 50 });

            const req = new Request("http://localhost/api/client-tasks/10/exercises", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ customName: "New Exercise", sets: 4 }),
            });
            const res = await POST(req, ctx);

            expect(res.status).toBe(200);
        });
    });

    describe("DELETE", () => {
        it("should delete exercise link", async () => {
            (prisma.clientTask.findFirst as any).mockResolvedValue({ id: 10 });
            // Mock findUnique that is called before delete for cache invalidation
            (prisma.clientTaskExercise.findUnique as any).mockResolvedValue({ clientTaskId: 10 });
            (prisma.clientTaskExercise.delete as any).mockResolvedValue({});

            const req = new Request("http://localhost/api/client-tasks/10/exercises?linkId=5", {
                method: "DELETE",
            });
            const res = await DELETE(req, ctx);

            expect(res.status).toBe(200);
        });
    });
});

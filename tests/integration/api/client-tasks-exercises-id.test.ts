import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, PUT, DELETE } from "@/app/api/client-tasks/[id]/exercises/[exerciseId]/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as exerciseService from "@/features/tasks/server/clientTaskExerciseService";

vi.mock("@upstash/redis", () => ({
    Redis: { fromEnv: vi.fn(() => null) },
}));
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
    parseIntParam: vi.fn((val: string) => {
        const n = Number(val);
        return Number.isInteger(n) && n > 0 ? n : null;
    }),
    parseBody: vi.fn(async (req) => {
        const body = await req.json();
        return { data: body, errorResponse: null };
    }),
}));
vi.mock("@/features/tasks/server/clientTaskExerciseService");

describe("API: /api/client-tasks/[id]/exercises/[exerciseId]", () => {
    const ctx = { params: Promise.resolve({ id: "10", exerciseId: "50" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "p-1", role: "PROVIDER" } });
    });

    describe("GET", () => {
        it("should return exercise by ID", async () => {
            (prisma.clientTask.findFirst as any).mockResolvedValue({ id: 10, ownerId: "p-1" });
            (exerciseService.getClientTaskExerciseById as any).mockResolvedValue({
                id: 50,
                clientTaskId: 10,
                customName: "Exercise",
            });

            const req = new Request("http://localhost/api/client-tasks/10/exercises/50");
            const res = await GET(req as any, ctx);

            expect(res.status).toBe(200);
        });

        it("should return 404 if not owner", async () => {
            (prisma.clientTask.findFirst as any).mockResolvedValue(null);

            const req = new Request("http://localhost/api/client-tasks/10/exercises/50");
            const res = await GET(req as any, ctx);

            expect(res.status).toBe(404);
        });
    });

    describe("PUT", () => {
        it("should update exercise", async () => {
            (prisma.clientTask.findFirst as any).mockResolvedValue({ id: 10, ownerId: "p-1" });
            (exerciseService.updateClientTaskExercise as any).mockResolvedValue({ id: 50, customName: "Updated" });

            const req = new Request("http://localhost/api/client-tasks/10/exercises/50", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ customName: "Updated" }),
            });
            const res = await PUT(req as any, ctx);

            expect(res.status).toBe(200);
        });
    });

    describe("DELETE", () => {
        it("should delete exercise", async () => {
            (prisma.clientTask.findFirst as any).mockResolvedValue({ id: 10, ownerId: "p-1" });
            (exerciseService.deleteClientTaskExercise as any).mockResolvedValue(undefined);

            const req = new Request("http://localhost/api/client-tasks/10/exercises/50", { method: "DELETE" });
            const res = await DELETE(req as any, ctx);

            expect(res.status).toBe(200);
        });
    });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/client-tasks/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";

// Mocks
vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        client: { findFirst: vi.fn() },
        clientTask: { findMany: vi.fn(), create: vi.fn() },
    };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");

describe("API: /api/client-tasks", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "provider-1", role: "PROVIDER" },
        });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
    });

    describe("GET", () => {
        it("should return tasks for valid clientId", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (prisma.clientTask.findMany as any).mockResolvedValue([
                { id: 10, title: "Treino A", dailyDone: {} },
            ]);

            const req = new Request("http://localhost/api/client-tasks?clientId=1");
            const res = await GET(req);

            expect(res.status).toBe(200);
            const json = await res.json();
            expect(json.data.items).toHaveLength(1);
            expect(json.data.items[0].title).toBe("Treino A");
        });

        it("should return 400 if clientId missing", async () => {
            const req = new Request("http://localhost/api/client-tasks");
            const res = await GET(req);
            expect(res.status).toBe(400);
        });

        it("should return 404 if client not owned by provider (IDOR)", async () => {
            (prisma.client.findFirst as any).mockResolvedValue(null);

            const req = new Request("http://localhost/api/client-tasks?clientId=999");
            const res = await GET(req);

            expect(res.status).toBe(404);
        });
    });

    describe("POST", () => {
        it("should create task successfully", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1, ownerId: "provider-1" });
            (prisma.clientTask.create as any).mockResolvedValue({
                id: 50,
                title: "Novo Treino",
                trainingType: "PEITO",
            });

            const req = new Request("http://localhost/api/client-tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: "Novo Treino",
                    clientId: 1,
                    trainingType: "PEITO",
                }),
            });

            const res = await POST(req);
            expect(res.status).toBe(201);

            const json = await res.json();
            expect(json.data.title).toBe("Novo Treino");
        });

        it("should return 404 if client not found", async () => {
            (prisma.client.findFirst as any).mockResolvedValue(null);

            const req = new Request("http://localhost/api/client-tasks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: "Test",
                    clientId: 999,
                    trainingType: "GERAL",
                }),
            });

            const res = await POST(req);
            expect(res.status).toBe(404);
        });
    });
});

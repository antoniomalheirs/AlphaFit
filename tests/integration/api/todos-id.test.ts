import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, PATCH, DELETE } from "@/app/api/todos/[id]/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = { todo: { findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() } };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");

describe("API: /api/todos/[id]", () => {
    const ctx = { params: Promise.resolve({ id: "5" }) };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "u-1" } });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
    });

    describe("GET", () => {
        it("should return todo", async () => {
            (prisma.todo.findFirst as any).mockResolvedValue({ id: 5, title: "Task" });
            const req = new Request("http://localhost/api/todos/5");
            const res = await GET(req as any, ctx);
            expect(res.status).toBe(200);
        });

        it("should return 404 if not found", async () => {
            (prisma.todo.findFirst as any).mockResolvedValue(null);
            const req = new Request("http://localhost/api/todos/999");
            const res = await GET(req as any, { params: Promise.resolve({ id: "999" }) });
            expect(res.status).toBe(404);
        });
    });

    describe("PATCH", () => {
        it("should update todo", async () => {
            (prisma.todo.findFirst as any).mockResolvedValue({ id: 5 });
            (prisma.todo.update as any).mockResolvedValue({ id: 5, done: true });

            const req = new Request("http://localhost/api/todos/5", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ done: true }),
            });
            const res = await PATCH(req as any, ctx);
            expect(res.status).toBe(200);
        });
    });

    describe("DELETE", () => {
        it("should delete todo", async () => {
            (prisma.todo.findFirst as any).mockResolvedValue({ id: 5 });
            (prisma.todo.delete as any).mockResolvedValue({});

            const req = new Request("http://localhost/api/todos/5", { method: "DELETE" });
            const res = await DELETE(req as any, ctx);
            expect(res.status).toBe(204);
        });
    });
});

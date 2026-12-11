import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/todos/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";
import * as csrf from "@/lib/csrf";

vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        todo: { findMany: vi.fn(), create: vi.fn() },
    };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");
vi.mock("@/lib/csrf");

describe("API: /api/todos", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({
            user: { id: "user-1", role: "CLIENT" },
        });
        (csrf.assertSameOrigin as any).mockReturnValue(null);
    });

    describe("GET", () => {
        it("should return user todos", async () => {
            const todos = [{ id: 1, title: "Task 1", completed: false }];
            (prisma.todo.findMany as any).mockResolvedValue(todos);

            const req = new Request("http://localhost/api/todos");
            const res = await GET(req as any);

            expect(res.status).toBe(200);
            const json = await res.json();
            expect(json.data.items).toEqual(todos);
            expect(json.data.nextCursor).toBe(null);

            expect(prisma.todo.findMany).toHaveBeenCalledWith(
                expect.objectContaining({ where: { userId: "user-1" } })
            );
        });
    });

    describe("POST", () => {
        it("should create todo", async () => {
            const created = { id: 5, title: "New Todo" };
            (prisma.todo.create as any).mockResolvedValue(created);

            const req = new Request("http://localhost/api/todos", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: "New Todo" }),
            });

            const res = await POST(req as any);
            expect(res.status).toBe(201);

            const json = await res.json();
            expect(json.data.title).toBe("New Todo");
        });
    });
});

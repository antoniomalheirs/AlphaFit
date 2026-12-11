import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, POST } from "@/app/api/client/todos/route";
import * as authz from "@/lib/authz";
import * as todoService from "@/features/todos/server/todoService";

vi.mock("@/lib/authz");
vi.mock("@/lib/api-utils", () => ({
    assertSameOrigin: vi.fn(() => null),
    parseBody: vi.fn(async (req) => {
        const body = await req.json();
        return { data: body, errorResponse: null };
    }),
}));
vi.mock("@/features/todos/server/todoService");

describe("API: /api/client/todos", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: { id: "c-1", role: "CLIENT" } });
    });

    describe("GET", () => {
        it("should return client todos", async () => {
            (todoService.listTodosForUser as any).mockResolvedValue([{ id: 1, title: "Task" }]);
            const req = new Request("http://localhost/api/client/todos");
            const res = await GET(req);
            expect(res.status).toBe(200);
        });
    });

    describe("POST", () => {
        it("should create todo", async () => {
            (todoService.createTodoForUser as any).mockResolvedValue({ id: 5, title: "New" });
            const req = new Request("http://localhost/api/client/todos", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: "New" }),
            });
            const res = await POST(req);
            expect(res.status).toBe(201);
        });
    });
});

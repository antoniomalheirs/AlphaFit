// tests/unit/services/todoService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    listTodosForUser,
    createTodoForUser,
} from "@/features/todos/server/todoService";
import { prisma } from "@/lib/prisma";

// Mock Prisma
vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        todo: {
            findMany: vi.fn(),
            create: vi.fn(),
        },
    },
}));

describe("todoService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("listTodosForUser", () => {
        it("should return all todos for a specific user", async () => {
            const userId = "user-123";
            const mockTodos = [
                {
                    id: 1,
                    title: "Comprar whey protein",
                    done: false,
                    userId: "user-123",
                    createdAt: new Date("2024-01-03"),
                },
                {
                    id: 2,
                    title: "Agendar consulta",
                    done: true,
                    userId: "user-123",
                    createdAt: new Date("2024-01-02"),
                },
                {
                    id: 3,
                    title: "Preparar marmitas",
                    done: false,
                    userId: "user-123",
                    createdAt: new Date("2024-01-01"),
                },
            ];

            (prisma.todo.findMany as any).mockResolvedValue(mockTodos);

            const result = await listTodosForUser(userId);

            expect(prisma.todo.findMany).toHaveBeenCalledWith({
                where: { userId: "user-123" },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                take: 101,
            });

            expect(result.items).toEqual(mockTodos);
            expect(result.items).toHaveLength(3);
            expect(result.nextCursor).toBe(null);
        });

        it("should return empty array when user has no todos", async () => {
            const userId = "user-no-todos";

            (prisma.todo.findMany as any).mockResolvedValue([]);

            const result = await listTodosForUser(userId);

            expect(prisma.todo.findMany).toHaveBeenCalledWith({
                where: { userId: "user-no-todos" },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                take: 101,
            });

            expect(result.items).toEqual([]);
            expect(result.items).toHaveLength(0);
        });

        it("should order todos by createdAt descending", async () => {
            const userId = "user-123";

            (prisma.todo.findMany as any).mockResolvedValue([]);

            await listTodosForUser(userId);

            expect(prisma.todo.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                })
            );
        });

        it("should filter todos by userId only", async () => {
            const userId = "specific-user";

            (prisma.todo.findMany as any).mockResolvedValue([]);

            await listTodosForUser(userId);

            expect(prisma.todo.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { userId: "specific-user" },
                })
            );
        });

        it("should include both done and not done todos", async () => {
            const userId = "user-123";
            const mockTodos = [
                {
                    id: 1,
                    title: "Done task",
                    done: true,
                    userId: "user-123",
                    createdAt: new Date(),
                },
                {
                    id: 2,
                    title: "Pending task",
                    done: false,
                    userId: "user-123",
                    createdAt: new Date(),
                },
            ];

            (prisma.todo.findMany as any).mockResolvedValue(mockTodos);

            const result = await listTodosForUser(userId);

            const doneCount = result.items.filter((t) => t.done).length;
            const pendingCount = result.items.filter((t) => !t.done).length;

            expect(doneCount).toBe(1);
            expect(pendingCount).toBe(1);
        });
    });

    describe("createTodoForUser", () => {
        it("should create a new todo with correct data", async () => {
            const userId = "user-123";
            const title = "Nova tarefa importante";

            const createdTodo = {
                id: 1,
                title: "Nova tarefa importante",
                done: false,
                userId: "user-123",
                createdAt: new Date(),
            };

            (prisma.todo.create as any).mockResolvedValue(createdTodo);

            const result = await createTodoForUser(userId, title);

            expect(prisma.todo.create).toHaveBeenCalledWith({
                data: {
                    title: "Nova tarefa importante",
                    userId: "user-123",
                    done: false,
                },
            });

            expect(result).toEqual(createdTodo);
            expect(result.title).toBe("Nova tarefa importante");
            expect(result.done).toBe(false);
        });

        it("should always set done to false for new todos", async () => {
            const userId = "user-456";
            const title = "Test todo";

            const createdTodo = {
                id: 2,
                title: "Test todo",
                done: false,
                userId: "user-456",
                createdAt: new Date(),
            };

            (prisma.todo.create as any).mockResolvedValue(createdTodo);

            const result = await createTodoForUser(userId, title);

            expect(prisma.todo.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    done: false,
                }),
            });

            expect(result.done).toBe(false);
        });

        it("should handle long todo titles", async () => {
            const userId = "user-123";
            const longTitle = "Esta é uma tarefa com um título muito longo que pode conter muitos detalhes sobre o que precisa ser feito incluindo instruções específicas e contexto adicional";

            const createdTodo = {
                id: 3,
                title: longTitle,
                done: false,
                userId: "user-123",
                createdAt: new Date(),
            };

            (prisma.todo.create as any).mockResolvedValue(createdTodo);

            const result = await createTodoForUser(userId, longTitle);

            expect(result.title).toBe(longTitle);
            expect(result.title.length).toBeGreaterThan(50);
        });

        it("should handle special characters in title", async () => {
            const userId = "user-123";
            const specialTitle = "Comprar @whey #protein & creatina (5kg) - R$ 299,90!";

            const createdTodo = {
                id: 4,
                title: specialTitle,
                done: false,
                userId: "user-123",
                createdAt: new Date(),
            };

            (prisma.todo.create as any).mockResolvedValue(createdTodo);

            const result = await createTodoForUser(userId, specialTitle);

            expect(result.title).toBe(specialTitle);
            expect(result.title).toContain("@");
            expect(result.title).toContain("#");
            expect(result.title).toContain("$");
        });

        it("should associate todo with correct user", async () => {
            const userId = "specific-user-id";
            const title = "User specific todo";

            const createdTodo = {
                id: 5,
                title: "User specific todo",
                done: false,
                userId: "specific-user-id",
                createdAt: new Date(),
            };

            (prisma.todo.create as any).mockResolvedValue(createdTodo);

            const result = await createTodoForUser(userId, title);

            expect(prisma.todo.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    userId: "specific-user-id",
                }),
            });

            expect(result.userId).toBe("specific-user-id");
        });

        it("should return the created todo with all properties", async () => {
            const userId = "user-123";
            const title = "Complete todo";

            const createdTodo = {
                id: 6,
                title: "Complete todo",
                done: false,
                userId: "user-123",
                createdAt: new Date("2024-01-15T10:00:00Z"),
            };

            (prisma.todo.create as any).mockResolvedValue(createdTodo);

            const result = await createTodoForUser(userId, title);

            expect(result).toHaveProperty("id");
            expect(result).toHaveProperty("title");
            expect(result).toHaveProperty("done");
            expect(result).toHaveProperty("userId");
            expect(result).toHaveProperty("createdAt");
        });

        it("should handle empty string title", async () => {
            const userId = "user-123";
            const emptyTitle = "";

            const createdTodo = {
                id: 7,
                title: "",
                done: false,
                userId: "user-123",
                createdAt: new Date(),
            };

            (prisma.todo.create as any).mockResolvedValue(createdTodo);

            const result = await createTodoForUser(userId, emptyTitle);

            expect(result.title).toBe("");
        });
    });

    describe("Integration scenarios", () => {
        it("should create and list todos in correct order", async () => {
            const userId = "user-integration";

            // Simular criação de 3 todos
            const todo1 = {
                id: 1,
                title: "First todo",
                done: false,
                userId: "user-integration",
                createdAt: new Date("2024-01-01"),
            };

            const todo2 = {
                id: 2,
                title: "Second todo",
                done: false,
                userId: "user-integration",
                createdAt: new Date("2024-01-02"),
            };

            const todo3 = {
                id: 3,
                title: "Third todo",
                done: false,
                userId: "user-integration",
                createdAt: new Date("2024-01-03"),
            };

            // Após criar 3 todos, listar deve retornar na ordem desc
            (prisma.todo.findMany as any).mockResolvedValue([todo3, todo2, todo1]);

            const result = await listTodosForUser(userId);

            expect(result.items[0].createdAt).toEqual(new Date("2024-01-03"));
            expect(result.items[1].createdAt).toEqual(new Date("2024-01-02"));
            expect(result.items[2].createdAt).toEqual(new Date("2024-01-01"));
        });

        it("should handle multiple users independently", async () => {
            const user1 = "user-1";
            const user2 = "user-2";

            const user1Todos = [
                { id: 1, title: "User 1 todo", userId: user1, done: false, createdAt: new Date() },
            ];

            const user2Todos = [
                { id: 2, title: "User 2 todo", userId: user2, done: false, createdAt: new Date() },
            ];

            (prisma.todo.findMany as any)
                .mockResolvedValueOnce(user1Todos)
                .mockResolvedValueOnce(user2Todos);

            const result1 = await listTodosForUser(user1);
            const result2 = await listTodosForUser(user2);

            expect(result1.items).toHaveLength(1);
            expect(result2.items).toHaveLength(1);
            expect(result1.items[0].userId).toBe(user1);
            expect(result2.items[0].userId).toBe(user2);
        });
    });
});

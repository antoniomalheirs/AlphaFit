// tests/unit/services/clientTaskService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    listClientTasksForOwner,
    listClientTasksForUserOrOwner,
    createClientTaskForOwner,
    updateClientTaskForOwner,
    deleteClientTaskForOwner,
    toggleTaskDayDone,
    createClientTaskExerciseForTask,
    updateExerciseSetsProgressForClient,
    type CreateClientTaskInput,
    type UpdateClientTaskInput,
    type ClientTaskExercisePayload,
} from "@/features/tasks/server/clientTaskService";
import { prisma } from "@/lib/prisma";

const clientTaskTransactionMocks = vi.hoisted(() => ({
    findUnique: vi.fn(),
    update: vi.fn(),
    queryRaw: vi.fn().mockResolvedValue([{ id: 1 }]),
    createMany: vi.fn().mockResolvedValue({ count: 1 }),
}));

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        client: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
        },
        clientTask: {
            findMany: vi.fn(),
            findUnique: clientTaskTransactionMocks.findUnique,
            create: vi.fn(),
            update: clientTaskTransactionMocks.update,
            delete: vi.fn(),
        },
        clientTaskExercise: {
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            aggregate: vi.fn(),
        },
        $queryRaw: clientTaskTransactionMocks.queryRaw,
        $transaction: vi.fn((callback: (tx: any) => unknown) => callback({
            $queryRaw: clientTaskTransactionMocks.queryRaw,
            clientTask: {
                findUnique: clientTaskTransactionMocks.findUnique,
                update: clientTaskTransactionMocks.update,
            },
            backgroundJob: { createMany: clientTaskTransactionMocks.createMany },
        })),
    },
}));

describe("clientTaskService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("listClientTasksForOwner", () => {
        it("should return null if client not found", async () => {
            (prisma.client.findFirst as any).mockResolvedValue(null);

            const result = await listClientTasksForOwner({
                ownerId: "owner-123",
                clientId: 1,
            });

            expect(result).toBe(null);
        });

        it("should return tasks for valid client", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (prisma.clientTask.findMany as any).mockResolvedValue([
                { id: 1, title: "Task 1" },
                { id: 2, title: "Task 2" },
            ]);

            const result = await listClientTasksForOwner({
                ownerId: "owner-123",
                clientId: 1,
            });

            expect(result).toHaveLength(2);
            expect(prisma.clientTask.findMany).toHaveBeenCalledWith({
                where: { clientId: 1, ownerId: "owner-123" },
                orderBy: { createdAt: "desc" },
            });
        });
    });

    describe("listClientTasksForUserOrOwner", () => {
        it("should throw error if client not found", async () => {
            (prisma.client.findUnique as any).mockResolvedValue(null);

            await expect(
                listClientTasksForUserOrOwner({
                    requesterId: "user-123",
                    clientId: 1,
                })
            ).rejects.toThrow("CLIENT_NOT_FOUND");
        });

        it("should throw FORBIDDEN if not owner or client", async () => {
            (prisma.client.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "owner-123",
                authUserId: "client-456",
            });

            await expect(
                listClientTasksForUserOrOwner({
                    requesterId: "stranger-789",
                    requesterRole: "CLIENT",
                    clientId: 1,
                })
            ).rejects.toThrow("FORBIDDEN");
        });

        it("should allow access for provider owner", async () => {
            (prisma.client.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "owner-123",
                authUserId: null,
            });
            (prisma.clientTask.findMany as any).mockResolvedValue([]);

            const result = await listClientTasksForUserOrOwner({
                requesterId: "owner-123",
                clientId: 1,
            });

            expect(result).toEqual([]);
        });

        it("should allow access for the client themselves", async () => {
            (prisma.client.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "owner-123",
                authUserId: "client-456",
            });
            (prisma.clientTask.findMany as any).mockResolvedValue([]);

            const result = await listClientTasksForUserOrOwner({
                requesterId: "client-456",
                clientId: 1,
            });

            expect(result).toEqual([]);
        });

        it("should allow access for ADMIN", async () => {
            (prisma.client.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "owner-123",
                authUserId: "client-456",
            });
            (prisma.clientTask.findMany as any).mockResolvedValue([]);

            const result = await listClientTasksForUserOrOwner({
                requesterId: "admin-789",
                requesterRole: "ADMIN",
                clientId: 1,
            });

            expect(result).toEqual([]);
        });
    });

    describe("createClientTaskForOwner", () => {
        it("should throw error if client not found", async () => {
            (prisma.client.findFirst as any).mockResolvedValue(null);

            const input: CreateClientTaskInput = {
                ownerId: "owner-123",
                clientId: 1,
                title: "New Task",
            };

            await expect(createClientTaskForOwner(input)).rejects.toThrow("CLIENT_NOT_FOUND");
        });

        it("should create task with trimmed title", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (prisma.clientTask.create as any).mockResolvedValue({
                id: 1,
                title: "Test Task",
            });

            const input: CreateClientTaskInput = {
                ownerId: "owner-123",
                clientId: 1,
                title: "  Test Task  ",
                description: "  Description  ",
            };

            await createClientTaskForOwner(input);

            expect(prisma.clientTask.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    title: "Test Task",
                    description: "Description",
                }),
            });
        });

        it("should normalize days of week", async () => {
            (prisma.client.findFirst as any).mockResolvedValue({ id: 1 });
            (prisma.clientTask.create as any).mockResolvedValue({ id: 1 });

            const input: CreateClientTaskInput = {
                ownerId: "owner-123",
                clientId: 1,
                title: "Task",
                daysOfWeek: ["MONDAY", "WEDNESDAY"],
            };

            await createClientTaskForOwner(input);

            expect(prisma.clientTask.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    daysOfWeek: ["MONDAY", "WEDNESDAY"],
                }),
            });
        });
    });

    describe("updateClientTaskForOwner", () => {
        it("should throw error if task not found", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue(null);

            const input: UpdateClientTaskInput = {
                id: 1,
                ownerId: "owner-123",
                title: "Updated",
            };

            await expect(updateClientTaskForOwner(input)).rejects.toThrow("TASK_NOT_FOUND");
        });

        it("should throw error if wrong owner", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "different-owner",
            });

            const input: UpdateClientTaskInput = {
                id: 1,
                ownerId: "owner-123",
                title: "Updated",
            };

            await expect(updateClientTaskForOwner(input)).rejects.toThrow("TASK_NOT_FOUND");
        });

        it("should update only provided fields", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "owner-123",
            });
            (prisma.clientTask.update as any).mockResolvedValue({ id: 1 });

            const input: UpdateClientTaskInput = {
                id: 1,
                ownerId: "owner-123",
                title: "New Title",
            };

            await updateClientTaskForOwner(input);

            expect(prisma.clientTask.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: { title: "New Title" },
            });
        });
    });

    describe("deleteClientTaskForOwner", () => {
        it("should throw error if task not found", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue(null);

            await expect(
                deleteClientTaskForOwner({ id: 1, ownerId: "owner-123" })
            ).rejects.toThrow("TASK_NOT_FOUND");
        });

        it("should delete task", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "owner-123",
            });
            (prisma.clientTask.delete as any).mockResolvedValue({});

            await deleteClientTaskForOwner({ id: 1, ownerId: "owner-123" });

            expect(prisma.clientTask.delete).toHaveBeenCalledWith({ where: { id: 1 } });
        });
    });

    describe("toggleTaskDayDone", () => {
        it("should throw error if task not found", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue(null);

            await expect(
                toggleTaskDayDone({
                    taskId: 1,
                    userId: "user-123",
                    day: "MONDAY",
                    done: true,
                })
            ).rejects.toThrow("TASK_NOT_FOUND");
        });

        it("should toggle day done status", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "owner-123",
                dailyDone: {},
                daysOfWeek: ["MONDAY", "WEDNESDAY"],
                done: false,
                client: { authUserId: "owner-123" },
            });
            (prisma.clientTask.update as any).mockResolvedValue({});

            await toggleTaskDayDone({
                taskId: 1,
                userId: "owner-123",
                day: "MONDAY",
                done: true,
            });

            expect(prisma.clientTask.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: expect.objectContaining({
                    dailyDone: expect.objectContaining({ MONDAY: true }),
                }),
            });
        });

        it("should mark task as fully done when all days complete", async () => {
            (prisma.clientTask.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "owner-123",
                dailyDone: { MONDAY: true },
                daysOfWeek: ["MONDAY", "WEDNESDAY"],
                done: false,
                client: { authUserId: "owner-123" },
            });
            (prisma.clientTask.update as any).mockResolvedValue({});

            await toggleTaskDayDone({
                taskId: 1,
                userId: "owner-123",
                day: "WEDNESDAY",
                done: true,
            });

            expect(prisma.clientTask.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: expect.objectContaining({
                    done: true,
                }),
            });
        });
    });

    describe("createClientTaskExerciseForTask", () => {
        it("should create exercise with default values", async () => {
            (prisma.clientTaskExercise.aggregate as any).mockResolvedValue({
                _max: { order: 0 },
            });
            (prisma.clientTaskExercise.create as any).mockResolvedValue({
                id: 1,
                customName: "Exercício",
            });

            const payload: ClientTaskExercisePayload = {};

            await createClientTaskExerciseForTask(1, payload);

            expect(prisma.clientTaskExercise.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    customName: "Exercício",
                    sets: 3,
                    repsMin: 8,
                    repsMax: 12,
                    restSeconds: 60,
                    order: 1,
                }),
                include: { template: true },
            });
        });

        it("should use provided values", async () => {
            (prisma.clientTaskExercise.aggregate as any).mockResolvedValue({
                _max: { order: 5 },
            });
            (prisma.clientTaskExercise.create as any).mockResolvedValue({ id: 1 });

            const payload: ClientTaskExercisePayload = {
                customName: "Supino",
                sets: 4,
                repsMin: 6,
                repsMax: 10,
                restSeconds: 90,
            };

            await createClientTaskExerciseForTask(1, payload);

            expect(prisma.clientTaskExercise.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    customName: "Supino",
                    sets: 4,
                    repsMin: 6,
                    repsMax: 10,
                    restSeconds: 90,
                    order: 6,
                }),
                include: { template: true },
            });
        });
    });

    describe("updateExerciseSetsProgressForClient", () => {
        it("should throw error if exercise not found", async () => {
            (prisma.clientTaskExercise.findUnique as any).mockResolvedValue(null);

            await expect(
                updateExerciseSetsProgressForClient({
                    exerciseId: 1,
                    userId: "user-123",
                    dayKey: "MONDAY",
                    setIndex: 0,
                    done: true,
                })
            ).rejects.toThrow("NOT_FOUND");
        });

        it("should throw FORBIDDEN if not client owner", async () => {
            (prisma.clientTaskExercise.findUnique as any).mockResolvedValue({
                id: 1,
                clientTask: {
                    client: { authUserId: "different-user" },
                },
            });

            await expect(
                updateExerciseSetsProgressForClient({
                    exerciseId: 1,
                    userId: "user-123",
                    dayKey: "MONDAY",
                    setIndex: 0,
                    done: true,
                })
            ).rejects.toThrow("FORBIDDEN");
        });

        it("should update sets progress", async () => {
            (prisma.clientTaskExercise.findUnique as any).mockResolvedValue({
                id: 1,
                sets: 3,
                setsProgress: {},
                clientTask: {
                    client: { authUserId: "user-123" },
                },
            });
            (prisma.clientTaskExercise.update as any).mockResolvedValue({
                id: 1,
                setsProgress: { MONDAY: [true, false, false] },
            });

            const result = await updateExerciseSetsProgressForClient({
                exerciseId: 1,
                userId: "user-123",
                dayKey: "MONDAY",
                setIndex: 0,
                done: true,
            });

            expect(result.setsProgress).toEqual({ MONDAY: [true, false, false] });
        });

        it("should throw error for invalid set index", async () => {
            (prisma.clientTaskExercise.findUnique as any).mockResolvedValue({
                id: 1,
                sets: 3,
                setsProgress: {},
                clientTask: {
                    client: { authUserId: "user-123" },
                },
            });

            await expect(
                updateExerciseSetsProgressForClient({
                    exerciseId: 1,
                    userId: "user-123",
                    dayKey: "MONDAY",
                    setIndex: 5,
                    done: true,
                })
            ).rejects.toThrow("INVALID_SET_INDEX");
        });
    });
});

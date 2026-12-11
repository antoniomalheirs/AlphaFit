// tests/unit/services/clientTaskExerciseService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    getClientTaskExerciseById,
    updateClientTaskExercise,
    deleteClientTaskExercise,
} from "@/features/tasks/server/clientTaskExerciseService";
import { prisma } from "@/lib/prisma";

// Mock both prisma and clientTaskService
vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        clientTaskExercise: {
            deleteMany: vi.fn(),
        },
    },
}));

vi.mock("@/features/tasks/server/clientTaskService", () => ({
    getClientTaskExerciseById: vi.fn(),
    updateClientTaskExerciseForTask: vi.fn(),
}));

import {
    getClientTaskExerciseById as mockGet,
    updateClientTaskExerciseForTask as mockUpdate,
} from "@/features/tasks/server/clientTaskService";

describe("clientTaskExerciseService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("getClientTaskExerciseById", () => {
        it("should delegate to clientTaskService", async () => {
            const mockExercise = {
                id: 1,
                customName: "Supino",
                sets: 4,
                reps: "10-12",
            };

            (mockGet as any).mockResolvedValue(mockExercise);

            const result = await getClientTaskExerciseById(1);

            expect(mockGet).toHaveBeenCalledWith(1);
            expect(result).toEqual(mockExercise);
        });
    });

    describe("updateClientTaskExercise", () => {
        it("should call updateClientTaskExerciseForTask with correct params", async () => {
            const taskId = 10;
            const exerciseId = 5;
            const payload = {
                customName: "Supino Inclinado",
                sets: 3,
                reps: "12",
            };

            const mockResult = {
                id: 5,
                ...payload,
                clientTaskId: 10,
            };

            (mockUpdate as any).mockResolvedValue(mockResult);

            const result = await updateClientTaskExercise(taskId, exerciseId, payload);

            expect(mockUpdate).toHaveBeenCalledWith(taskId, exerciseId, payload);
            expect(result).toEqual(mockResult);
        });

        it("should prevent cross-task updates via composite key", async () => {
            const taskId = 10;
            const exerciseId = 5;
            const payload = { customName: "Test" };

            (mockUpdate as any).mockResolvedValue({});

            await updateClientTaskExercise(taskId, exerciseId, payload);

            // Verifica que usa taskId + exerciseId (composite)
            expect(mockUpdate).toHaveBeenCalledWith(taskId, exerciseId, expect.any(Object));
        });
    });

    describe("deleteClientTaskExercise", () => {
        it("should delete exercise with composite constraint", async () => {
            const taskId = 10;
            const exerciseId = 5;

            (prisma.clientTaskExercise.deleteMany as any).mockResolvedValue({ count: 1 });

            const result = await deleteClientTaskExercise(taskId, exerciseId);

            expect(prisma.clientTaskExercise.deleteMany).toHaveBeenCalledWith({
                where: {
                    id: exerciseId,
                    clientTaskId: taskId,
                },
            });

            expect(result.count).toBe(1);
        });

        it("should return count 0 when exercise not found", async () => {
            (prisma.clientTaskExercise.deleteMany as any).mockResolvedValue({ count: 0 });

            const result = await deleteClientTaskExercise(999, 999);

            expect(result.count).toBe(0);
        });

        it("should prevent deleting from wrong task", async () => {
            const taskId = 10;
            const exerciseId = 5;

            (prisma.clientTaskExercise.deleteMany as any).mockResolvedValue({ count: 0 });

            await deleteClientTaskExercise(taskId, exerciseId);

            // Verifica que usa AMBOS id e clientTaskId
            expect(prisma.clientTaskExercise.deleteMany).toHaveBeenCalledWith({
                where: expect.objectContaining({
                    id: exerciseId,
                    clientTaskId: taskId,
                }),
            });
        });
    });
});

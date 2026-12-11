// tests/unit/services/trainingSessionService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock Prisma
const trainingTransactionMocks = vi.hoisted(() => ({
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    rewardCreate: vi.fn(),
    rewardFind: vi.fn().mockResolvedValue({ sessionId: 1, userId: "client-456", processedAt: null }),
    rewardUpdate: vi.fn(),
    userFind: vi.fn().mockResolvedValue({
        currentStreak: 4,
        longestStreak: 10,
        totalWorkouts: 49,
        lastTrainingDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
        streakFreezes: 0,
    }),
    userUpdate: vi.fn().mockResolvedValue({ streakFreezes: 0 }),
}));
vi.mock("@/lib/prisma", () => ({
    prisma: {
        client: {
            findFirst: vi.fn(),
        },
        clientTask: {
            findFirst: vi.fn(),
        },
        trainingSession: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            findUniqueOrThrow: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        sessionGamificationReward: {
            findUnique: trainingTransactionMocks.rewardFind,
            create: trainingTransactionMocks.rewardCreate,
            update: trainingTransactionMocks.rewardUpdate,
        },
        $transaction: vi.fn((callback: (tx: any) => unknown) => callback({
            trainingSession: { updateMany: trainingTransactionMocks.updateMany },
            sessionGamificationReward: {
                findUnique: trainingTransactionMocks.rewardFind,
                create: trainingTransactionMocks.rewardCreate,
                update: trainingTransactionMocks.rewardUpdate,
            },
            $queryRaw: vi.fn().mockResolvedValue([{ id: "client-456" }]),
            user: { findUnique: trainingTransactionMocks.userFind, update: trainingTransactionMocks.userUpdate },
        })),
    },
}));

// Mock gamification services
vi.mock("@/lib/streakService", () => ({
    updateStreak: vi.fn(() => ({
        currentStreak: 5,
        longestStreak: 10,
        totalWorkouts: 50,
        isNewStreak: false,
        milestoneReached: null,
    })),
}));

vi.mock("@/lib/badgeService", () => ({
    checkAndAwardBadges: vi.fn(() => []),
    BADGE_INFO: {},
}));

vi.mock("@/lib/xpService", () => ({
    awardXP: vi.fn(() => ({
        xpAwarded: 100,
        totalXP: 1000,
        level: 5,
        leveledUp: false,
        previousLevel: 4,
        levelTitle: "Guerreiro",
    })),
    XP_REWARDS: { WORKOUT_COMPLETE: 50, STREAK_DAY: 10, BADGE_EARNED: 100 },
    getLevelProgress: vi.fn(() => ({ current: 100, total: 500, percentage: 20 })),
}));

import { prisma } from "@/lib/prisma";
import {
    listSessionsForPeriod,
    getSessionById,
    createSession,
    updateSession,
    completeSession,
    deleteSession,
} from "@/features/training-sessions/server/trainingSessionService";

describe("trainingSessionService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        trainingTransactionMocks.updateMany.mockResolvedValue({ count: 1 });
        trainingTransactionMocks.rewardFind.mockResolvedValue({ sessionId: 1, userId: "client-456", processedAt: null });
        trainingTransactionMocks.userFind.mockResolvedValue({
            currentStreak: 4, longestStreak: 10, totalWorkouts: 49,
            lastTrainingDate: new Date(Date.now() - 24 * 60 * 60 * 1000), streakFreezes: 0,
        });
        trainingTransactionMocks.userUpdate.mockResolvedValue({ streakFreezes: 0 });
    });

    describe("listSessionsForPeriod", () => {
        it("should list sessions for PROVIDER within date range", async () => {
            const mockSessions = [
                { id: 1, scheduledAt: new Date(), status: "SCHEDULED", clientTask: { id: 1, title: "Treino A" } },
                { id: 2, scheduledAt: new Date(), status: "COMPLETED", clientTask: { id: 2, title: "Treino B" } },
            ];

            (prisma.trainingSession.findMany as any).mockResolvedValue(mockSessions);

            const result = await listSessionsForPeriod({
                userId: "provider-123",
                userRole: "PROVIDER",
                startDate: new Date("2025-01-01"),
                endDate: new Date("2025-01-31"),
            });

            expect(prisma.trainingSession.findMany).toHaveBeenCalled();
            expect(result).toHaveLength(2);
            expect(result[0].id).toBe(1);
        });

        it("should return empty array for CLIENT without client record", async () => {
            (prisma.trainingSession.findMany as any).mockResolvedValue([]);

            const result = await listSessionsForPeriod({
                userId: "client-123",
                userRole: "CLIENT",
                startDate: new Date("2025-01-01"),
                endDate: new Date("2025-01-31"),
            });

            expect(result).toEqual([]);
            expect(prisma.trainingSession.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: expect.objectContaining({ clientTask: { client: { authUserId: "client-123" } } }),
            }));
        });

        it("should filter by clientId for ADMIN", async () => {
            (prisma.trainingSession.findMany as any).mockResolvedValue([]);

            await listSessionsForPeriod({
                userId: "admin-123",
                userRole: "ADMIN",
                startDate: new Date("2025-01-01"),
                endDate: new Date("2025-01-31"),
                clientId: 42,
            });

            expect(prisma.trainingSession.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        clientTask: expect.objectContaining({ clientId: 42 }),
                    }),
                })
            );
        });

        it("should filter by status", async () => {
            (prisma.trainingSession.findMany as any).mockResolvedValue([]);

            await listSessionsForPeriod({
                userId: "provider-123",
                userRole: "PROVIDER",
                startDate: new Date("2025-01-01"),
                endDate: new Date("2025-01-31"),
                statusFilter: ["COMPLETED"],
            });

            expect(prisma.trainingSession.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        status: { in: ["COMPLETED"] },
                    }),
                })
            );
        });
    });

    describe("getSessionById", () => {
        it("should return session when user has access", async () => {
            const mockSession = {
                id: 1,
                scheduledAt: new Date(),
                clientTask: {
                    ownerId: "provider-123",
                    client: { id: 1, name: "John", authUserId: "client-456" },
                    exercises: [],
                },
            };

            (prisma.trainingSession.findUnique as any).mockResolvedValue(mockSession);

            const result = await getSessionById(1, "provider-123", "PROVIDER");

            expect(result).toEqual(mockSession);
        });

        it("should return null when session not found", async () => {
            (prisma.trainingSession.findUnique as any).mockResolvedValue(null);

            const result = await getSessionById(999, "provider-123", "PROVIDER");

            expect(result).toBeNull();
        });

        it("should return null when PROVIDER doesn't own the session", async () => {
            const mockSession = {
                id: 1,
                clientTask: {
                    ownerId: "other-provider",
                    client: { authUserId: "client-456" },
                },
            };

            (prisma.trainingSession.findUnique as any).mockResolvedValue(mockSession);

            const result = await getSessionById(1, "provider-123", "PROVIDER");

            expect(result).toBeNull();
        });
    });

    describe("createSession", () => {
        it("should create session for valid clientTask", async () => {
            const mockTask = { id: 1, title: "Treino A" };
            const mockSession = {
                id: 1,
                clientTaskId: 1,
                scheduledAt: new Date("2025-01-15T10:00:00"),
                status: "SCHEDULED",
                clientTask: mockTask,
            };

            (prisma.clientTask.findFirst as any).mockResolvedValue(mockTask);
            (prisma.trainingSession.create as any).mockResolvedValue(mockSession);

            const result = await createSession(
                { clientTaskId: 1, scheduledAt: new Date("2025-01-15T10:00:00") },
                "provider-123",
                "PROVIDER"
            );

            expect(result.id).toBe(1);
            expect(result.status).toBe("SCHEDULED");
        });

        it("should throw when clientTask not found", async () => {
            (prisma.clientTask.findFirst as any).mockResolvedValue(null);

            await expect(
                createSession(
                    { clientTaskId: 999, scheduledAt: new Date() },
                    "provider-123",
                    "PROVIDER"
                )
            ).rejects.toThrow("Tarefa não encontrada");
        });
    });

    describe("updateSession", () => {
        it("should update session with new data", async () => {
            const mockSession = {
                id: 1,
                clientTask: {
                    ownerId: "provider-123",
                    client: { authUserId: "client-456" },
                },
            };

            const updatedSession = { ...mockSession, notes: "Updated notes" };

            (prisma.trainingSession.findUnique as any).mockResolvedValue(mockSession);
            (prisma.trainingSession.update as any).mockResolvedValue(updatedSession);

            const result = await updateSession(
                1,
                { notes: "Updated notes" },
                "provider-123",
                "PROVIDER"
            );

            expect(result.notes).toBe("Updated notes");
        });

        it("should throw when session not found", async () => {
            (prisma.trainingSession.findUnique as any).mockResolvedValue(null);

            await expect(
                updateSession(999, { notes: "test" }, "provider-123", "PROVIDER")
            ).rejects.toThrow("Sessão não encontrada");
        });
    });

    describe("completeSession", () => {
        it("should complete session and return gamification for CLIENT", async () => {
            const mockSession = {
                id: 1,
                notes: "Original",
                clientTask: {
                    ownerId: "provider-123",
                    client: { authUserId: "client-456" },
                },
            };

            const completedSession = {
                ...mockSession,
                status: "COMPLETED",
                completedAt: new Date(),
            };

            (prisma.trainingSession.findUnique as any).mockResolvedValue(mockSession);
            (prisma.trainingSession.findUniqueOrThrow as any).mockResolvedValue(completedSession);

            const result = await completeSession(
                1,
                { durationMinutes: 45 },
                "client-456",
                "CLIENT"
            );

            expect(result.session.status).toBe("COMPLETED");
            expect(result.gamification).not.toBeNull();
            expect(result.gamification?.streak.current).toBe(5);
        });

        it("should not return gamification for PROVIDER", async () => {
            const mockSession = {
                id: 1,
                clientTask: {
                    ownerId: "provider-123",
                    client: { authUserId: "client-456" },
                },
            };

            (prisma.trainingSession.findUnique as any).mockResolvedValue(mockSession);
            (prisma.trainingSession.findUniqueOrThrow as any).mockResolvedValue({
                ...mockSession,
                status: "COMPLETED",
            });

            const result = await completeSession(
                1,
                { durationMinutes: 45 },
                "provider-123",
                "PROVIDER"
            );

            expect(result.gamification).toBeNull();
        });
    });

    describe("deleteSession", () => {
        it("should delete session when PROVIDER owns it", async () => {
            const mockSession = {
                id: 1,
                clientTask: { ownerId: "provider-123" },
            };

            (prisma.trainingSession.findUnique as any).mockResolvedValue(mockSession);
            (prisma.trainingSession.delete as any).mockResolvedValue(mockSession);

            const result = await deleteSession(1, "provider-123", "PROVIDER");

            expect(result.deleted).toBe(true);
            expect(prisma.trainingSession.delete).toHaveBeenCalledWith({ where: { id: 1 } });
        });

        it("should throw when PROVIDER doesn't own the session", async () => {
            const mockSession = {
                id: 1,
                clientTask: { ownerId: "other-provider" },
            };

            (prisma.trainingSession.findUnique as any).mockResolvedValue(mockSession);

            await expect(
                deleteSession(1, "provider-123", "PROVIDER")
            ).rejects.toThrow("Sessão não encontrada");
        });

        it("should allow ADMIN to delete any session", async () => {
            const mockSession = {
                id: 1,
                clientTask: { ownerId: "other-provider" },
            };

            (prisma.trainingSession.findUnique as any).mockResolvedValue(mockSession);
            (prisma.trainingSession.delete as any).mockResolvedValue(mockSession);

            const result = await deleteSession(1, "admin-123", "ADMIN");

            expect(result.deleted).toBe(true);
        });
    });
});

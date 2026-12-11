
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    createClientTaskForOwner,
    toggleTaskDayDone,
    updateExerciseSetsProgressForClient
} from '@/features/tasks/server/clientTaskService';
import { prisma } from '@/lib/prisma';
import { notifyNewTask } from '@/lib/pushNotifications';

// Mock dependencies
const taskTransactionMocks = vi.hoisted(() => ({
    findUnique: vi.fn(),
    update: vi.fn(),
    queryRaw: vi.fn().mockResolvedValue([{ id: 10 }]),
    createMany: vi.fn().mockResolvedValue({ count: 1 }),
}));
vi.mock('@/lib/prisma', () => ({
    prisma: {
        client: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
        },
        clientTask: {
            create: vi.fn(),
            update: taskTransactionMocks.update,
            delete: vi.fn(),
            findUnique: taskTransactionMocks.findUnique,
            findMany: vi.fn(),
        },
        clientTaskExercise: {
            findUnique: vi.fn(),
            update: vi.fn(),
            aggregate: vi.fn(),
            create: vi.fn(),
            delete: vi.fn(),
        },
        $transaction: vi.fn((callback: (tx: any) => unknown) => callback({
            $queryRaw: taskTransactionMocks.queryRaw,
            clientTask: {
                findUnique: taskTransactionMocks.findUnique,
                update: taskTransactionMocks.update,
            },
            backgroundJob: { createMany: taskTransactionMocks.createMany },
        })),
    },
}));

vi.mock('@/lib/pushNotifications', () => ({
    notifyNewTask: vi.fn().mockResolvedValue(true),
}));

describe('clientTaskService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        taskTransactionMocks.queryRaw.mockResolvedValue([{ id: 10 }]);
    });

    describe('createClientTaskForOwner', () => {
        it('should create task and notify client if authUser exists', async () => {
            const input = {
                ownerId: 'provider-1',
                clientId: 1,
                title: 'New Task',
                description: 'Desc',
                trainingType: 'COSTAS', // Valid enum
                daysOfWeek: ['MONDAY', 'WEDNESDAY'], // Valid enums
            };

            vi.mocked(prisma.client.findFirst).mockResolvedValue({
                id: 1,
                ownerId: 'provider-1',
                authUserId: 'user-client-1',
            } as any);

            vi.mocked(prisma.clientTask.create).mockResolvedValue({
                id: 100,
                title: 'New Task',
                trainingType: 'COSTAS',
                daysOfWeek: ['MONDAY', 'WEDNESDAY'],
                // other fields...
            } as any);

            await createClientTaskForOwner(input);

            expect(prisma.clientTask.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    title: 'New Task',
                    ownerId: 'provider-1',
                    clientId: 1,
                    trainingType: 'COSTAS',
                    daysOfWeek: ['MONDAY', 'WEDNESDAY'],
                    description: 'Desc',
                }),
            });

            expect(notifyNewTask).toHaveBeenCalledWith('user-client-1', 'New Task', 100);
        });

        it('should throw if client not found or not owned by provider', async () => {
            vi.mocked(prisma.client.findFirst).mockResolvedValue(null);

            await expect(createClientTaskForOwner({
                ownerId: 'provider-1',
                clientId: 999,
                title: 'Task',
            })).rejects.toThrow('CLIENT_NOT_FOUND');
        });
    });

    // ... (list access control tests remain unchanged as they passed) ...

    describe('toggleTaskDayDone', () => {
        it('should toggle day and update allDone status correctly', async () => {
            vi.mocked(prisma.clientTask.findUnique).mockResolvedValue({
                id: 10,
                ownerId: 'provider-1',
                daysOfWeek: ['MONDAY', 'TUESDAY'], // valid enums
                dailyDone: { 'MONDAY': true },
                done: false,
                client: { authUserId: 'client-1' },
            } as any);

            // Mock update return
            vi.mocked(prisma.clientTask.update).mockResolvedValue({ id: 10 } as any);

            // Toggle Tuesday to true -> Should make allDone = true
            await toggleTaskDayDone({
                taskId: 10,
                userId: 'client-1',
                day: 'TUESDAY', // valid enum
                done: true,
            });

            expect(prisma.clientTask.update).toHaveBeenCalledWith({
                where: { id: 10 },
                data: {
                    dailyDone: expect.objectContaining({ 'MONDAY': true, 'TUESDAY': true }),
                    done: true
                },
            });
        });

        it('should verify ownership before toggling', async () => {
            vi.mocked(prisma.clientTask.findUnique).mockResolvedValue({
                id: 10,
                ownerId: 'provider-1',
                client: { authUserId: 'client-1' },
            } as any);

            await expect(toggleTaskDayDone({
                taskId: 10,
                userId: 'random-user',
                day: 'MONDAY',
                done: true,
            })).rejects.toThrow('FORBIDDEN');
        });
    });

    describe('updateExerciseSetsProgressForClient', () => {
        it('should update sets progress correctly', async () => {
            vi.mocked(prisma.clientTaskExercise.findUnique).mockResolvedValue({
                id: 50,
                sets: 3,
                setsProgress: { 'MONDAY': [false, false, false] },
                clientTask: { client: { authUserId: 'user-1' } },
            } as any);

            // Mock update return to prevent crash
            vi.mocked(prisma.clientTaskExercise.update).mockResolvedValue({
                id: 50,
                setsProgress: { 'MONDAY': [false, true, false] }
            } as any);

            await updateExerciseSetsProgressForClient({
                exerciseId: 50,
                userId: 'user-1',
                dayKey: 'MONDAY',
                setIndex: 1, // 2nd set
                done: true,
            });

            expect(prisma.clientTaskExercise.update).toHaveBeenCalledWith({
                where: { id: 50 },
                data: {
                    setsProgress: { 'MONDAY': [false, true, false] }
                }
            });
        });
    });
});

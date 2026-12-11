
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    syncClientsToOffline,
    syncTasksToOffline,
    syncExercisesToOffline,
    syncTodosToOffline,
    getOfflineTaskExercises,
    clearAllOfflineData,
    syncUserToOffline
} from '@/lib/offlineStore';

// 1. Hoist the mocks so they can be referenced inside vi.mock AND existing tests
const mocks = vi.hoisted(() => {
    const tableMethods = {
        bulkPut: vi.fn().mockResolvedValue(true),
        put: vi.fn().mockResolvedValue(true),
        toArray: vi.fn().mockResolvedValue([]),
        clear: vi.fn().mockResolvedValue(undefined),
        where: vi.fn().mockReturnThis(),
        equals: vi.fn().mockReturnThis(),
        filter: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: vi.fn().mockResolvedValue(null),
    };
    return { tableMethods };
});

vi.mock('dexie', () => {
    return {
        default: class MockDexie {
            // Assign shared mock references
            clients = { ...mocks.tableMethods };
            tasks = { ...mocks.tableMethods };
            exercises = { ...mocks.tableMethods };
            assessments = { ...mocks.tableMethods };
            user = { ...mocks.tableMethods };
            todos = { ...mocks.tableMethods };
            feedbackThreads = { ...mocks.tableMethods };
            taskExercises = { ...mocks.tableMethods };
            clientHeatmaps = { ...mocks.tableMethods };
            feedbackMessages = { ...mocks.tableMethods };
            achievements = { ...mocks.tableMethods };
            leaderboard = { ...mocks.tableMethods };
            mutationQueue = { ...mocks.tableMethods };
            syncStatus = { ...mocks.tableMethods };
            calendarDays = { ...mocks.tableMethods };

            constructor() { }

            version() {
                return {
                    stores: vi.fn().mockReturnThis()
                };
            }

            transaction(...args: any[]) {
                // Determine callback: usually the last argument
                const callback = args[args.length - 1];
                if (typeof callback === 'function') {
                    return callback();
                }
                return Promise.resolve();
            }
        }
    };
});

describe('offlineStore', () => {
    // Access the hoisted spies directly for assertions
    const { tableMethods } = mocks;

    beforeEach(() => {
        vi.clearAllMocks();
        // Polyfill indexedDB check for isOfflineStorageAvailable
        if (typeof window !== 'undefined') {
            Object.defineProperty(window, 'indexedDB', {
                value: { open: vi.fn() },
                writable: true,
                configurable: true // Allow reset
            });
        }
    });

    describe('syncClientsToOffline', () => {
        it('should bulkPut clients and update syncStatus', async () => {
            const clients = [
                { id: 1, name: 'Client A', email: 'a@test.com' },
                { id: 2, name: 'Client B', email: 'b@test.com' }
            ];

            await syncClientsToOffline(clients);

            expect(tableMethods.bulkPut).toHaveBeenCalledWith(expect.arrayContaining([
                expect.objectContaining({ id: 1, name: 'Client A' }),
                expect.objectContaining({ id: 2, name: 'Client B' })
            ]));
        });
    });

    describe('syncTasksToOffline', () => {
        it('should map and save tasks', async () => {
            const tasks = [
                { id: 101, title: 'Task 1', done: true, clientId: 1 },
            ];

            await syncTasksToOffline(tasks);

            expect(tableMethods.bulkPut).toHaveBeenCalledWith(expect.arrayContaining([
                expect.objectContaining({
                    id: 101,
                    title: 'Task 1',
                    completed: true
                })
            ]));
        });
    });

    describe('syncExercisesToOffline', () => {
        it('should transform and save exercises', async () => {
            const exercises = [
                { id: 50, name: 'Push Up', primaryMuscle: 'CHEST' }
            ];
            await syncExercisesToOffline(exercises);
            expect(tableMethods.bulkPut).toHaveBeenCalledWith(expect.arrayContaining([
                expect.objectContaining({ id: 50, name: 'Push Up' })
            ]));
        });
    });

    describe('syncTodosToOffline', () => {
        it('should save todos', async () => {
            const todos = [{ id: 9, title: 'Buy milk' }];
            await syncTodosToOffline(todos);
            expect(tableMethods.bulkPut).toHaveBeenCalledWith(expect.arrayContaining([
                expect.objectContaining({ id: 9, title: 'Buy milk' })
            ]));
        });
    });

    describe('syncUserToOffline', () => {
        it('should clear old user and put new user', async () => {
            const user = { id: 'u1', name: 'User 1', email: 'u1@test.com', role: 'CLIENT' };

            await syncUserToOffline(user);

            expect(tableMethods.clear).toHaveBeenCalled();
            expect(tableMethods.put).toHaveBeenCalledWith(expect.objectContaining({
                id: 'u1',
                email: 'u1@test.com'
            }));
        });
    });

    describe('getOfflineTaskExercises', () => {
        it('should filter by clientTaskId when valid ID provided', async () => {
            const taskId = 123;
            // Provide a return value for this specific test
            tableMethods.toArray.mockResolvedValueOnce([{ id: 1, clientTaskId: 123 }]);

            const result = await getOfflineTaskExercises(taskId);

            expect(tableMethods.filter).toHaveBeenCalled();
            expect(result).toHaveLength(1);
        });
    });

    describe('clearAllOfflineData', () => {
        it('should clear all supported tables', async () => {
            await clearAllOfflineData();

            // Check calls on multiple tables (they share the same spy, so it should be called multiple times)
            expect(tableMethods.clear).toHaveBeenCalled();
            expect(tableMethods.clear.mock.calls.length).toBeGreaterThanOrEqual(10);
        });
    });
});

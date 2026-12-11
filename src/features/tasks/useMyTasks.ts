// src/features/tasks/useMyTasks.ts
import { useOfflineAwareData } from '@/hooks/useOfflineAwareData';
import { getOfflineTasks, type OfflineTask } from '@/lib/offlineStore';
import type { ClientTask } from '@/features/tasks/types';
import { apiGet } from '@/lib/apiClient';

type UseMyTasksResult = {
    tasks: ClientTask[];
    hasData: boolean;
    loading: boolean;
    error: unknown;
    isOffline: boolean;
    isStale: boolean;
    refresh: () => Promise<ClientTask[] | undefined>;
};

/**
 * Hook for CLIENT users to fetch their own tasks.
 * Calls the /api/my-tasks endpoint which filters by authUserId server-side.
 * Falls back to IndexedDB when offline.
 */
export function useMyTasks(): UseMyTasksResult {
    // Offline fetcher - get tasks from IndexedDB
    const offlineFetcher = async () => {
        const offlineTasks = await getOfflineTasks();
        // Transform to ClientTask format
        return offlineTasks.map((t: OfflineTask) => ({
            id: t.id,
            title: t.title,
            description: t.description,
            trainingType: t.trainingType as ClientTask['trainingType'],
            clientId: t.clientId,
            ownerId: t.ownerId,
            done: t.completed,
            daysOfWeek: t.daysOfWeek ?? [],
            dailyDone: t.dailyDone ?? {},
            createdAt: t.date,
            updatedAt: t.date,
        } as ClientTask));
    };

    const result = useOfflineAwareData<ClientTask[]>({
        key: ['my-tasks'],
        fetcher: async () => {
            const data = await apiGet<ClientTask[]>('/api/my-tasks');
            const tasks = data || [];

            // Persist to offline store asynchronously
            import('@/lib/offlineStore').then(({ syncTasksToOffline }) => {
                syncTasksToOffline(tasks).catch(err =>
                    console.error('Failed to sync tasks to offline store:', err)
                );
            });

            return tasks;
        },
        offlineFetcher,
        defaultValue: [],
    });

    return {
        tasks: result.data,
        hasData: result.hasData,
        loading: result.loading,
        error: result.error,
        isOffline: result.isOffline,
        isStale: result.isStale,
        refresh: result.refresh,
    };
}

// src/lib/offlineMutations.ts
// Pre-configured mutation helpers for specific API endpoints
// This ensures compatibility between offline queue and real API endpoints

import {
    addMutationToQueue,
    requestBackgroundSync,
    type MutationType
} from './offlineStore';

/**
 * Queue a task day completion for offline sync
 * Endpoint: POST /api/client-tasks/[taskId]/day-done
 * Payload: { day?: string, done: boolean }
 */
export async function queueTaskDayDone(
    taskId: number,
    done: boolean,
    day?: string
): Promise<string> {
    const endpoint = `/api/client-tasks/${taskId}/day-done`;
    const payload = { done, day };

    const mutationId = await addMutationToQueue(
        'TASK_DAY_DONE',
        endpoint,
        'POST',
        payload,
        { taskId, previousDone: !done } // rollback data
    );

    await requestBackgroundSync();
    return mutationId;
}

/**
 * Queue a todo toggle for offline sync
 * Endpoint: PATCH /api/todos/[todoId]
 * Payload: { done: boolean }
 */
export async function queueTodoToggle(
    todoId: number,
    done: boolean
): Promise<string> {
    const endpoint = `/api/todos/${todoId}`;
    const payload = { done };

    const mutationId = await addMutationToQueue(
        'TODO_TOGGLE',
        endpoint,
        'PATCH',
        payload,
        { todoId, previousDone: !done } // rollback data
    );

    await requestBackgroundSync();
    return mutationId;
}

/**
 * Queue sets progress update for offline sync
 * Endpoint: PUT /api/client-task-exercises/[id]/sets-progress
 * Payload: { dayOfWeek: 'MON'|'TUE'|..., setsDone: number }
 */
export async function queueSetsProgress(
    exerciseId: number,
    dayOfWeek: 'SUN' | 'MON' | 'TUE' | 'WED' | 'THU' | 'FRI' | 'SAT',
    setsDone: number,
    previousSets?: number
): Promise<string> {
    const endpoint = `/api/client-task-exercises/${exerciseId}/sets-progress`;
    const payload = { dayOfWeek, setsDone };

    const mutationId = await addMutationToQueue(
        'SETS_PROGRESS',
        endpoint,
        'PUT', // API uses PUT, not PATCH
        payload,
        { exerciseId, dayOfWeek, previousSets } // rollback data
    );

    await requestBackgroundSync();
    return mutationId;
}

/**
 * Create a mutation helper with fallback for a specific action
 * Returns a function that tries online first, queues offline on failure
 */
export function createOfflineFallbackMutation<TPayload extends Record<string, unknown>>(
    type: MutationType,
    getEndpoint: (payload: TPayload) => string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'POST'
) {
    return async (
        payload: TPayload,
        rollbackData?: Record<string, unknown>
    ): Promise<{ success: boolean; queued: boolean; response?: unknown; mutationId?: string }> => {
        const endpoint = getEndpoint(payload);

        try {
            const response = await fetch(endpoint, {
                method,
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include', // Include cookies for auth + CSRF
                body: JSON.stringify(payload),
            });

            if (response.ok) {
                const data = await response.json();
                return { success: true, queued: false, response: data };
            }

            // API returned error - queue for retry
            throw new Error(`HTTP ${response.status}`);

        } catch {
            console.log(`[OfflineMutation] API failed, queueing offline: ${type}`);

            const mutationId = await addMutationToQueue(
                type,
                endpoint,
                method,
                payload,
                rollbackData
            );

            await requestBackgroundSync();

            return { success: false, queued: true, mutationId };
        }
    };
}

// Pre-configured mutation with fallback for task day done
export const executeTaskDayDoneWithFallback = createOfflineFallbackMutation<{
    taskId: number;
    done: boolean;
    day?: string;
}>(
    'TASK_DAY_DONE',
    (p) => `/api/client-tasks/${p.taskId}/day-done`,
    'POST'
);

// Pre-configured mutation with fallback for todo toggle
export const executeTodoToggleWithFallback = createOfflineFallbackMutation<{
    todoId: number;
    done: boolean;
}>(
    'TODO_TOGGLE',
    (p) => `/api/todos/${p.todoId}`,
    'PATCH'
);

// src/hooks/useOptimisticMutation.ts
// Hook for optimistic updates with offline queue fallback

"use client";

import { useState, useCallback } from 'react';
import { useOnlineStatus } from './useOffline';
import {
    addMutationToQueue,
    requestBackgroundSync,
    processMutationQueue,
    type MutationType
} from '@/lib/offlineStore';

type MutationState = 'idle' | 'pending' | 'success' | 'error' | 'queued';

interface OptimisticMutationOptions<TData, TPayload> {
    // The mutation type for the queue
    mutationType: MutationType;
    // API endpoint
    endpoint: string;
    // HTTP method
    method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    // Called immediately to update UI optimistically
    onOptimisticUpdate?: (payload: TPayload) => void;
    // Called to rollback on failure
    onRollback?: (rollbackData: TData) => void;
    // Called on successful sync
    onSuccess?: (response: TData) => void;
    // Called on error
    onError?: (error: Error) => void;
}

interface OptimisticMutationResult<TPayload> {
    mutate: (payload: TPayload, rollbackData?: Record<string, unknown>) => Promise<void>;
    state: MutationState;
    error: Error | null;
    isOfflineQueued: boolean;
}

export function useOptimisticMutation<TData = unknown, TPayload = Record<string, unknown>>(
    options: OptimisticMutationOptions<TData, TPayload>
): OptimisticMutationResult<TPayload> {
    const [state, setState] = useState<MutationState>('idle');
    const [error, setError] = useState<Error | null>(null);
    const [isOfflineQueued, setIsOfflineQueued] = useState(false);
    const isOnline = useOnlineStatus();

    const {
        mutationType,
        endpoint,
        method = 'POST',
        onOptimisticUpdate,
        onRollback,
        onSuccess,
        onError,
    } = options;

    const mutate = useCallback(async (
        payload: TPayload,
        rollbackData?: Record<string, unknown>
    ) => {
        setState('pending');
        setError(null);
        setIsOfflineQueued(false);

        // Apply optimistic update immediately
        if (onOptimisticUpdate) {
            onOptimisticUpdate(payload);
        }

        // If offline, queue the mutation
        if (!isOnline) {
            try {
                await addMutationToQueue(
                    mutationType,
                    endpoint,
                    method,
                    payload as Record<string, unknown>,
                    rollbackData
                );
                setState('queued');
                setIsOfflineQueued(true);

                // Request background sync for when we come back online
                await requestBackgroundSync();

                console.log(`[Optimistic] 📥 Mutation queued offline: ${mutationType}`);
            } catch (err) {
                // Rollback on queue failure
                if (onRollback && rollbackData) {
                    onRollback(rollbackData as TData);
                }
                const mutationError = err instanceof Error ? err : new Error('Failed to queue mutation');
                setError(mutationError);
                setState('error');
                onError?.(mutationError);
            }
            return;
        }

        // Online: Try to execute immediately
        try {
            const response = await fetch(endpoint, {
                method,
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include', // Include cookies for auth + CSRF
                body: JSON.stringify(payload),
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${await response.text()}`);
            }

            const data = await response.json();
            setState('success');
            onSuccess?.(data);

            // Also process any pending mutations in the queue
            processMutationQueue().catch(console.error);

        } catch (err) {
            console.warn(`[Optimistic] ⚠️ API failed, queueing mutation: ${mutationType}`);

            // API failed - queue for retry
            try {
                await addMutationToQueue(
                    mutationType,
                    endpoint,
                    method,
                    payload as Record<string, unknown>,
                    rollbackData
                );
                setState('queued');
                setIsOfflineQueued(true);
                await requestBackgroundSync();
            } catch {
                // Complete failure - rollback
                if (onRollback && rollbackData) {
                    onRollback(rollbackData as TData);
                }
                const mutationError = err instanceof Error ? err : new Error('Mutation failed');
                setError(mutationError);
                setState('error');
                onError?.(mutationError);
            }
        }
    }, [isOnline, mutationType, endpoint, method, onOptimisticUpdate, onRollback, onSuccess, onError]);

    return { mutate, state, error, isOfflineQueued };
}

/**
 * Simpler hook for fire-and-forget mutations with optimistic UI
 */
export function useOptimisticAction<T>(
    mutationType: MutationType,
    endpoint: string,
    onOptimisticUpdate: (data: T) => void,
    options?: { method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE' }
) {
    const { mutate, state, isOfflineQueued } = useOptimisticMutation<unknown, T>({
        mutationType,
        endpoint,
        method: options?.method ?? 'POST',
        onOptimisticUpdate,
    });

    return {
        execute: mutate,
        isPending: state === 'pending',
        isQueued: isOfflineQueued,
    };
}

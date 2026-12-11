
// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useOptimisticMutation } from '@/hooks/useOptimisticMutation';
import { MutationType } from '@/lib/offlineStore';
import * as offlineHooks from '@/hooks/useOffline'; // Import everything to spy on exports
import * as offlineStore from '@/lib/offlineStore';

// Mock dependencies
vi.mock('@/lib/offlineStore', () => ({
    addMutationToQueue: vi.fn(),
    requestBackgroundSync: vi.fn(),
    processMutationQueue: vi.fn().mockResolvedValue(undefined),
}));

// Mock useOnlineStatus
vi.mock('@/hooks/useOffline', () => ({
    useOnlineStatus: vi.fn(),
}));

describe('useOptimisticMutation Hook', () => {
    const mockOnOptimisticUpdate = vi.fn();
    const mockOnRollback = vi.fn();
    const mockOnSuccess = vi.fn();
    const mockOnError = vi.fn();

    const defaultOptions = {
        mutationType: 'CREATE_TODO' as MutationType,
        endpoint: '/api/test',
        onOptimisticUpdate: mockOnOptimisticUpdate,
        onRollback: mockOnRollback,
        onSuccess: mockOnSuccess,
        onError: mockOnError,
    };

    beforeEach(() => {
        vi.clearAllMocks();
        // Default to online
        vi.mocked(offlineHooks.useOnlineStatus).mockReturnValue(true);
        // Mock global fetch
        global.fetch = vi.fn();
    });

    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('should perform optimistic update immediately', async () => {
        vi.mocked(global.fetch).mockResolvedValue({
            ok: true,
            json: async () => ({ success: true }),
        } as Response);

        const { result } = renderHook(() => useOptimisticMutation(defaultOptions));

        const payload = { text: 'New Item' };

        await act(async () => {
            await result.current.mutate(payload);
        });

        expect(mockOnOptimisticUpdate).toHaveBeenCalledWith(payload);
        expect(result.current.state).toBe('success');
    });

    it('should queue mutation when offline', async () => {
        // Simulate offline
        vi.mocked(offlineHooks.useOnlineStatus).mockReturnValue(false);

        const { result } = renderHook(() => useOptimisticMutation(defaultOptions));

        const payload = { text: 'Offline Item' };
        const rollbackData = { text: 'Old Item' };

        await act(async () => {
            await result.current.mutate(payload, rollbackData);
        });

        // Should still call optimistic update
        expect(mockOnOptimisticUpdate).toHaveBeenCalledWith(payload);

        // Should call addMutationToQueue
        expect(offlineStore.addMutationToQueue).toHaveBeenCalledWith(
            'CREATE_TODO' as MutationType,
            '/api/test',
            'POST',
            payload,
            rollbackData
        );

        expect(result.current.state).toBe('queued');
        expect(result.current.isOfflineQueued).toBe(true);
    });

    it('should call onSuccess and process queue when API succeeds', async () => {
        const responseData = { id: 1, text: 'New Item' };
        vi.mocked(global.fetch).mockResolvedValue({
            ok: true,
            json: async () => responseData,
        } as Response);

        const { result } = renderHook(() => useOptimisticMutation(defaultOptions));

        await act(async () => {
            await result.current.mutate({ text: 'New Item' });
        });

        expect(mockOnSuccess).toHaveBeenCalledWith(responseData);
        expect(result.current.state).toBe('success');
        expect(offlineStore.processMutationQueue).toHaveBeenCalled();
    });

    it('should queue mutation if API fails (fallback mode)', async () => {
        // Simulate API failure even though online
        vi.mocked(global.fetch).mockRejectedValue(new Error('Network Error'));

        const { result } = renderHook(() => useOptimisticMutation(defaultOptions));

        await act(async () => {
            await result.current.mutate({ text: 'Fallback Item' });
        });

        // Should fallback to queue
        expect(offlineStore.addMutationToQueue).toHaveBeenCalled();
        expect(result.current.state).toBe('queued');
        expect(result.current.isOfflineQueued).toBe(true);
    });

    it('should rollback if queueing fails', async () => {
        // Simulate API failure AND Queue failure
        vi.mocked(global.fetch).mockRejectedValue(new Error('Network Error'));
        vi.mocked(offlineStore.addMutationToQueue).mockRejectedValue(new Error('Storage Full'));

        const { result } = renderHook(() => useOptimisticMutation(defaultOptions));

        const payload = { text: 'Fatal Item' };
        const rollbackData = { prev: 'Previous' };

        await act(async () => {
            await result.current.mutate(payload, rollbackData);
        });

        // Optimistic update happened...
        expect(mockOnOptimisticUpdate).toHaveBeenCalled();

        // But then rollback should happen
        expect(mockOnRollback).toHaveBeenCalledWith(rollbackData);
        expect(mockOnError).toHaveBeenCalled();
        expect(result.current.state).toBe('error');
    });
});

// src/hooks/useOffline.ts
// Hook para gerenciar estado offline e sincronização

"use client";

import { useState, useEffect, useCallback, useSyncExternalStore, useRef } from 'react';
import { useSession } from 'next-auth/react';
import {
    isOfflineStorageAvailable,
    syncClientsToOffline,
    syncExercisesToOffline,
    syncTasksToOffline,
    syncAssessmentsToOffline,
    syncAchievementsToOffline,
    syncLeaderboardToOffline,
    getOfflineClients,
    getOfflineExercises,
    getOfflineTasks,
    getOfflineAssessments,
    getSyncStatus,
    tryAcquireOfflineDataSyncLock,
    releaseOfflineDataSyncLock,
    isOfflineDataSyncLocked,
    processMutationQueue,
    getMutationQueueSummary,
    updateMutationStatus,
    type OfflineClient,
    type OfflineExercise,
    type OfflineTask,
    type OfflineAssessment,
    type OfflineMutation,
    type SyncStatus,
} from '@/lib/offlineStore';

// Sync intervals (in milliseconds)
const PERIODIC_SYNC_INTERVAL = 5 * 60 * 1000; // 5 minutes
const MIN_SYNC_INTERVAL = 30 * 1000; // 30 seconds minimum between syncs
let offlineSyncInFlight = false;
let lastOfflineSyncStartedAt = 0;
let offlinePreloadInFlight = false;
let lastCriticalPreloadStartedAt = 0;

interface SyncResult {
    success: boolean;
    error: string | null;
    timestamp: Date;
    processed?: number;
    failed?: number;
}

interface OfflineState {
    isOnline: boolean;
    isStorageAvailable: boolean;
    isSyncing: boolean;
    lastSyncTime: Date | null;
    syncStatus: SyncStatus[];
    pendingMutations: number;
    failedMutations: OfflineMutation[];
    lastSyncResult: SyncResult | null;
}

interface OfflineActions {
    syncAll: () => Promise<void>;
    preloadCriticalData: () => Promise<void>;
    processPendingMutations: () => Promise<void>;
    retryFailedMutation: (id: string) => Promise<void>;
    discardFailedMutation: (id: string) => Promise<void>;
    getClients: () => Promise<OfflineClient[]>;
    getExercises: () => Promise<OfflineExercise[]>;
    getTasks: () => Promise<OfflineTask[]>;
    getAssessments: (clientId?: number) => Promise<OfflineAssessment[]>;
}

async function fetchApiData<T>(url: string): Promise<T> {
    const response = await fetch(url, { credentials: 'include' });
    if (!response.ok) {
        throw new Error(`Falha ao sincronizar ${url}: HTTP ${response.status}`);
    }
    const payload: unknown = await response.json();
    if (payload && typeof payload === 'object' && 'data' in payload) {
        return payload.data as T;
    }
    return payload as T;
}

async function fetchApiList<T>(url: string): Promise<T[]> {
    const payload = await fetchApiData<unknown>(url);
    if (Array.isArray(payload)) return payload as T[];
    if (payload && typeof payload === 'object' && 'items' in payload && Array.isArray(payload.items)) {
        return payload.items as T[];
    }
    return [];
}

async function getOfflineSyncUrls(): Promise<{ clients: unknown[]; exercises: unknown[]; tasks: unknown[]; assessments: unknown[] }> {
    const user = await fetchApiData<{ role?: string }>('/api/me');
    if (user.role === 'CLIENT') {
        const [tasks, assessments] = await Promise.all([
            fetchApiList('/api/my-tasks?limit=100&skip=0'),
            fetchApiList('/api/my-assessments?limit=100&skip=0'),
        ]);
        return { clients: [], exercises: [], tasks, assessments };
    }

    const clients = await fetchApiList<{ id: number }>('/api/clients?limit=100');
    const clientIds = clients.map(client => client.id).filter(Number.isSafeInteger);
    if (clientIds.length === 0) return { clients, exercises: [], tasks: [], assessments: [] };

    const ids = encodeURIComponent(clientIds.join(','));
    const [exercises, tasks, assessments] = await Promise.all([
        fetchApiList('/api/exercise-templates?limit=100'),
        fetchApiList(`/api/client-tasks/bulk?clientIds=${ids}&limit=100&skip=0`),
        fetchApiList(`/api/client-assessments/bulk?clientIds=${ids}&perClientLimit=24`),
    ]);
    return { clients, exercises, tasks, assessments };
}

export function useOffline(): OfflineState & OfflineActions {
    const { status: sessionStatus } = useSession();
    const previousOnlineState = useRef(true);
    const [state, setState] = useState<OfflineState>({
        isOnline: true,
        isStorageAvailable: false,
        isSyncing: false,
        lastSyncTime: null,
        syncStatus: [],
        pendingMutations: 0,
        failedMutations: [],
        lastSyncResult: null,
    });

    // Carrega status de sincronização do IndexedDB
    const loadSyncStatus = useCallback(async () => {
        if (!isOfflineStorageAvailable()) return;

        try {
            const [status, mutationSummary] = await Promise.all([
                getSyncStatus(),
                getMutationQueueSummary(),
            ]);
            const lastSync = status.reduce((latest, s) => {
                // 🔧 FIX: lastSynced may be a string after JSON deserialization, convert to Date
                const syncDate = s.lastSynced instanceof Date ? s.lastSynced : new Date(s.lastSynced);
                return syncDate > (latest || new Date(0)) ? syncDate : latest;
            }, null as Date | null);

            setState(prev => ({
                ...prev,
                syncStatus: status,
                lastSyncTime: lastSync,
                pendingMutations: mutationSummary.pendingCount,
                failedMutations: mutationSummary.failedMutations,
            }));
        } catch (err) {
            console.error('[Offline] Erro ao carregar status:', err);
        }
    }, []);

    // Detecta mudanças de conexão
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const updateOnlineStatus = () => {
            setState(prev => ({ ...prev, isOnline: navigator.onLine }));
        };

        // Estado inicial
        setState(prev => ({
            ...prev,
            isOnline: navigator.onLine,
            isStorageAvailable: isOfflineStorageAvailable(),
        }));

        // Listeners
        window.addEventListener('online', updateOnlineStatus);
        window.addEventListener('offline', updateOnlineStatus);

        // Carrega status de sync ao montar
        loadSyncStatus();

        return () => {
            window.removeEventListener('online', updateOnlineStatus);
            window.removeEventListener('offline', updateOnlineStatus);
        };
    }, [loadSyncStatus]);

    // Sincroniza todos os dados quando online
    const syncAll = useCallback(async () => {
        if (sessionStatus !== 'authenticated' || !state.isOnline || !state.isStorageAvailable) {
            return;
        }
        // Several mounted UI components use this hook; share their in-flight work.
        if (offlineSyncInFlight) return;
        if (Date.now() - lastOfflineSyncStartedAt < MIN_SYNC_INTERVAL) return;

        // Check minimum interval
        if (state.lastSyncTime) {
            const elapsed = Date.now() - state.lastSyncTime.getTime();
            if (elapsed < MIN_SYNC_INTERVAL) {
                console.log('[Offline] Skipping sync - too soon');
                return;
            }
        }
        if (!tryAcquireOfflineDataSyncLock()) return;

        offlineSyncInFlight = true;
        lastOfflineSyncStartedAt = Date.now();
        setState(prev => ({ ...prev, isSyncing: true }));

        try {
            // Fetch dados e salva localmente
            const syncData = await getOfflineSyncUrls();

            // Sync para IndexedDB
            await syncClientsToOffline(syncData.clients);
            await syncExercisesToOffline(syncData.exercises);
            await syncTasksToOffline(syncData.tasks);
            await syncAssessmentsToOffline(syncData.assessments);

            // Atualiza status
            await loadSyncStatus();
            console.log('[Offline] ✅ Sincronização completa');

            setState(prev => ({
                ...prev,
                lastSyncResult: {
                    success: true,
                    error: null,
                    timestamp: new Date(),
                },
            }));

        } catch (err) {
            console.error('[Offline] Erro na sincronização:', err);
            setState(prev => ({
                ...prev,
                lastSyncResult: {
                    success: false,
                    error: err instanceof Error ? err.message : 'Unknown error',
                    timestamp: new Date(),
                },
            }));
        } finally {
            offlineSyncInFlight = false;
            releaseOfflineDataSyncLock();
            setState(prev => ({ ...prev, isSyncing: false }));
        }
    }, [sessionStatus, state.isOnline, state.isStorageAvailable, state.lastSyncTime, loadSyncStatus]);

    // Preload dados críticos para gamificação
    const preloadCriticalData = useCallback(async () => {
        if (sessionStatus !== 'authenticated' || !state.isOnline || !state.isStorageAvailable) {
            console.log('[Offline] Preload skipped - offline or no storage');
            return;
        }
        if (offlinePreloadInFlight) return;
        if (Date.now() - lastCriticalPreloadStartedAt < MIN_SYNC_INTERVAL) return;
        if (isOfflineDataSyncLocked()) {
            await new Promise(resolve => setTimeout(resolve, 500));
            return preloadCriticalData();
        }
        if (!tryAcquireOfflineDataSyncLock()) return;

        offlinePreloadInFlight = true;
        lastCriticalPreloadStartedAt = Date.now();
        console.log('[Offline] 📥 Preloading critical data...');
        setState(prev => ({ ...prev, isSyncing: true }));

        try {
            const user = await fetchApiData<{ role?: string }>('/api/me');
            const clientRows = user.role === 'CLIENT'
                ? []
                : await fetchApiList<{ id: number }>('/api/clients?limit=100');
            const clientIds = clientRows.map(client => client.id).filter(Number.isSafeInteger);
            const tasksUrl = user.role === 'CLIENT'
                ? '/api/my-tasks?limit=100&skip=0'
                : clientIds.length
                    ? `/api/client-tasks/bulk?clientIds=${encodeURIComponent(clientIds.join(','))}&limit=100&skip=0`
                    : null;
            const [achievementsRes, leaderboardRes, tasksRes] = await Promise.allSettled([
                fetch('/api/me/achievements', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
                fetch('/api/leaderboard', { credentials: 'include' }).then(r => r.ok ? r.json() : null),
                tasksUrl ? fetchApiList(tasksUrl) : Promise.resolve([]),
            ]);

            if (achievementsRes.status === 'fulfilled' && achievementsRes.value) {
                await syncAchievementsToOffline(achievementsRes.value);
            }

            if (leaderboardRes.status === 'fulfilled' && leaderboardRes.value) {
                const lb = leaderboardRes.value;
                type StreakLeaderboardEntry = {
                    rank: number;
                    id: string;
                    name?: string | null;
                    image?: string | null;
                    currentStreak: number;
                    isCurrentUser?: boolean;
                };
                type WorkoutsLeaderboardEntry = {
                    rank: number;
                    id: string;
                    name?: string | null;
                    image?: string | null;
                    totalWorkouts: number;
                    isCurrentUser?: boolean;
                };
                await syncLeaderboardToOffline({
                    streakRanking: lb.streakLeaderboard?.map((u: StreakLeaderboardEntry) => ({
                        rank: u.rank,
                        userId: u.id,
                        name: u.name || 'Usuário',
                        image: u.image,
                        value: u.currentStreak,
                        isCurrentUser: u.isCurrentUser,
                    })) || [],
                    workoutRanking: lb.workoutsLeaderboard?.map((u: WorkoutsLeaderboardEntry) => ({
                        rank: u.rank,
                        userId: u.id,
                        name: u.name || 'Usuário',
                        image: u.image,
                        value: u.totalWorkouts,
                        isCurrentUser: u.isCurrentUser,
                    })) || [],
                    currentUserStreakRank: typeof lb.currentUser?.streakRank === 'number' ? lb.currentUser.streakRank : null,
                    currentUserWorkoutRank: typeof lb.currentUser?.workoutsRank === 'number' ? lb.currentUser.workoutsRank : null,
                });
            }

            if (tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value)) {
                await syncTasksToOffline(tasksRes.value);
            }

            await loadSyncStatus();
            console.log('[Offline] ✅ Critical data preloaded');

        } catch (err) {
            console.error('[Offline] Erro no preload:', err);
        } finally {
            offlinePreloadInFlight = false;
            releaseOfflineDataSyncLock();
            setState(prev => ({ ...prev, isSyncing: false }));
        }
    }, [sessionStatus, state.isOnline, state.isStorageAvailable, loadSyncStatus]);

    // Process pending mutations
    const processPendingMutations = useCallback(async () => {
        if (sessionStatus !== 'authenticated' || !state.isOnline || !state.isStorageAvailable) return;

        try {
            const result = await processMutationQueue();
            console.log(`[Offline] Processed ${result.processed} mutations, ${result.remaining} remaining`);

            setState(prev => ({
                ...prev,
                lastSyncResult: {
                    success: result.failed === 0,
                    error: result.failed > 0 ? `${result.failed} mutation(s) failed` : null,
                    timestamp: new Date(),
                    processed: result.processed,
                    failed: result.failed,
                },
            }));

            await loadSyncStatus();
        } catch (err) {
            console.error('[Offline] Error processing mutations:', err);
        }
    }, [sessionStatus, state.isOnline, state.isStorageAvailable, loadSyncStatus]);

    // Retry a failed mutation
    const retryFailedMutation = useCallback(async (id: string) => {
        if (!state.isOnline) return;

        // Reset retry count and mark as pending
        await updateMutationStatus(id, 'PENDING');

        // Immediately try to process
        await processPendingMutations();
    }, [state.isOnline, processPendingMutations]);

    // Discard a failed mutation
    const discardFailedMutation = useCallback(async (id: string) => {
        await updateMutationStatus(id, 'COMPLETED'); // Mark as completed to remove
        await loadSyncStatus();
    }, [loadSyncStatus]);

    // Flush queued edits immediately when the connection returns. Background
    // Sync is unavailable to browsers opened on non-secure LAN HTTP origins.
    useEffect(() => {
        if (
            sessionStatus === 'authenticated'
            && state.isOnline
            && !previousOnlineState.current
            && state.isStorageAvailable
        ) {
            void processPendingMutations();
        }
        previousOnlineState.current = state.isOnline;
    }, [sessionStatus, state.isOnline, state.isStorageAvailable, processPendingMutations]);

    // Auto-sync quando volta online (executado apenas uma vez quando a conexão é restaurada)
    useEffect(() => {
        if (sessionStatus === 'authenticated' && state.isOnline && state.isStorageAvailable && !state.isSyncing) {
            // Delay para garantir que a conexão está estável
            const timeout = setTimeout(() => {
                syncAll();
            }, 2000);
            return () => clearTimeout(timeout);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- Executar ao autenticar ou mudar conexão/storage, não a cada atualização de syncAll
    }, [sessionStatus, state.isOnline, state.isStorageAvailable]);

    // Periodic sync every 5 minutes
    useEffect(() => {
        if (sessionStatus !== 'authenticated' || !state.isOnline || !state.isStorageAvailable) return;

        const interval = setInterval(() => {
            if (!state.isSyncing) {
                console.log('[Offline] ⏰ Periodic sync triggered');
                processPendingMutations();
            }
        }, PERIODIC_SYNC_INTERVAL);

        return () => clearInterval(interval);
    }, [sessionStatus, state.isOnline, state.isStorageAvailable, state.isSyncing, processPendingMutations]);

    return {
        ...state,
        syncAll,
        preloadCriticalData,
        processPendingMutations,
        retryFailedMutation,
        discardFailedMutation,
        getClients: getOfflineClients,
        getExercises: getOfflineExercises,
        getTasks: getOfflineTasks,
        getAssessments: getOfflineAssessments,
    };
}

/**
 * Hook simplificado para apenas verificar status online
 * IMPORTANTE: Usa navigator.onLine como estado inicial para evitar
 * que o SWR tente fetch online quando está offline no reload
 */
export function useOnlineStatus(): boolean {
    // CRITICAL: Inicializa com o estado REAL de conexão via useSyncExternalStore
    const isOnline = useSyncExternalStore(
        (callback) => {
            window.addEventListener('online', callback);
            window.addEventListener('offline', callback);
            return () => {
                window.removeEventListener('online', callback);
                window.removeEventListener('offline', callback);
            };
        },
        () => navigator.onLine,
        () => true
    );

    return isOnline;
}

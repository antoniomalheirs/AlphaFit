// src/components/InitialSync.tsx
// Componente que força cache de TODOS os dados ao logar no app
// USA AS MESMAS FUNÇÕES DE API QUE O RESTO DO APP

"use client";

import { useEffect, useState, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2 } from 'lucide-react';
import {
    isOfflineStorageAvailable,
    syncClientsToOffline,
    syncExercisesToOffline,
    syncTasksToOffline,
    syncUserToOffline,
    syncAssessmentsToOffline,
    syncFeedbackThreadsToOffline,
    syncTaskExercisesToOffline,
    syncClientHeatmapToOffline,
    syncFeedbackMessagesToOffline,
    syncCalendarToOffline, // 📅 Calendar offline support
    getSyncStatus,
    ensureCryptoRestored,
    tryAcquireOfflineDataSyncLock,
    releaseOfflineDataSyncLock,
    initDexieCrypto, // 🔐 For encrypting all offline data
    restoreDexieCrypto, // 🔐 For restoring keys on reload
    clearDexieCrypto,
    clearAllOfflineData,
} from '@/lib/offlineStore';

// Importa as MESMAS funções de API usadas pelo resto do app
import { listClients } from '@/features/clients/api';
import { listExerciseTemplates } from '@/features/exercises/api';
import { listClientTasks, listClientTasksForClients } from '@/features/tasks/api';
import { listTaskExercisesForTasks } from '@/features/tasks/exercisesApi';
import { listClientAssessmentsForClients, listMyAssessments } from '@/features/assessments/api';
import { OFFLINE_ASSESSMENT_HISTORY_PER_CLIENT } from '@/features/assessments/constants';
import { listFeedbackThreads, listFeedbackThreadsPage, listFeedbackMessagesForThreads } from '@/features/feedback/api';
import { listClientHeatmaps } from '@/features/analytics/api';
import { apiGet } from '@/lib/apiClient';
import { mapWithConcurrency, MAX_OFFLINE_SYNC_RECORDS } from '@/lib/mapWithConcurrency';

// ==========================================
// CONFIGURAÇÃO
// ==========================================
const SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutos entre syncs automáticos
const SYNC_PAGE_SIZE = 100;

async function loadAllPages<T>(fetchPage: (skip: number, limit: number) => Promise<T[]>): Promise<T[]> {
    const items: T[] = [];
    let skip = 0;

    while (true) {
        const page = await fetchPage(skip, SYNC_PAGE_SIZE);
        if (items.length + page.length > MAX_OFFLINE_SYNC_RECORDS) {
            throw new Error(`Offline sync exceeds ${MAX_OFFLINE_SYNC_RECORDS} records`);
        }
        items.push(...page);
        if (page.length < SYNC_PAGE_SIZE) return items;
        skip += SYNC_PAGE_SIZE;
    }
}

// Rotas que o Service Worker deve cachear para navegação offline
const ROUTES_TO_CACHE = [
    '/',
    '/app',
    '/login',
    '/register',
    '/clients',
    '/exercises',
    '/client-tasks',
    '/client-assessments',
    '/calendar', // 📅 Calendar page
    '/heatmap',
    '/hits-heatmap',
    '/feedback',
    '/profile',
    '/subscription',
    '/offline.html',
    '/manifest.json',
];

// Páginas que precisam ter seus bundles JS pré-cacheados via Next.js router.prefetch()
const PAGES_TO_PREFETCH = [
    '/app',
    '/clients',
    '/exercises',
    '/client-tasks',
    '/client-assessments',
    '/calendar', // 📅 Calendar page
    '/heatmap',
    '/hits-heatmap',
    '/feedback',
    '/profile',
    '/subscription',
];

// Assets estáticos
const STATIC_ASSETS = [
    '/AppIcon.ico',
    '/AppIconSec.ico',
    '/heatmap-front-lines.svg',
    '/heatmap-back-lines.svg',
];

interface SyncProgress {
    routes: 'pending' | 'syncing' | 'done' | 'error';
    bundles: 'pending' | 'syncing' | 'done' | 'error';
    user: 'pending' | 'syncing' | 'done' | 'error';
    clients: 'pending' | 'syncing' | 'done' | 'error';
    exercises: 'pending' | 'syncing' | 'done' | 'error';
    tasks: 'pending' | 'syncing' | 'done' | 'error';
    assessments: 'pending' | 'syncing' | 'done' | 'error';
    heatmaps: 'pending' | 'syncing' | 'done' | 'error';
    feedback: 'pending' | 'syncing' | 'done' | 'error';
    messages: 'pending' | 'syncing' | 'done' | 'error';
    calendar: 'pending' | 'syncing' | 'done' | 'error'; // 📅 Calendar
}

export function InitialSync() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [isVisible, setIsVisible] = useState(false);
    const [isClosing, setIsClosing] = useState(false); // Nova: animação de saída
    const [isOnline, setIsOnline] = useState(() =>
        typeof window !== 'undefined' ? navigator.onLine : true
    );
    const [syncError, setSyncError] = useState<string | null>(null);
    const hasTriggeredSync = useRef(false);
    // Estado para expandir/colapsar e fechar
    const [isExpanded, setIsExpanded] = useState(false);
    const [isDismissed, setIsDismissed] = useState(false);

    const [progress, setProgress] = useState<SyncProgress>({
        routes: 'pending',
        bundles: 'pending',
        user: 'pending',
        clients: 'pending',
        exercises: 'pending',
        tasks: 'pending',
        assessments: 'pending',
        heatmaps: 'pending',
        feedback: 'pending',
        messages: 'pending',
        calendar: 'pending', // 📅 Calendar
    });

    // Detecta status de conexão
    useEffect(() => {
        if (typeof window === 'undefined') return;

        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    // 🔐 Restore encryption keys on mount (critical for offline reading)
    useEffect(() => {
        const restoreKeys = async () => {
            if (session?.user?.id) {
                const owner = localStorage.getItem('dexie_crypto_user_id');
                if (owner && owner !== session.user.id) {
                    await clearDexieCrypto();
                    await clearAllOfflineData();
                }
                const success = await restoreDexieCrypto(session.user.id);
                await ensureCryptoRestored(session.user.id);
                if (success) {
                    console.log('[InitialSync] 🔐 Keys restored from session storage');
                } else {
                    // Try to init if restore fails (and we have user ID)
                    // But strictly, we should rely on login to init. 
                    // If restore fails here, it might mean cleared cache. 
                    // Sync will re-init.
                    console.log('[InitialSync] 🔐 Keys could not be restored (will be re-inited on sync)');
                }
            }
        };
        void restoreKeys().catch((error) => {
            console.error('[InitialSync] Failed to clear previous user offline data:', error);
        });
    }, [session?.user?.id]);

    // Função para fechar com animação de fade-out
    const closeWithAnimation = useCallback(() => {
        setIsClosing(true);
        setTimeout(() => {
            setIsVisible(false);
            setIsClosing(false);
        }, 300); // Duração da animação de fade-out
    }, []);

    // Verifica se deve sincronizar (agora com smart caching)
    const shouldSync = useCallback(async (): Promise<boolean> => {
        if (!isOfflineStorageAvailable()) return false;

        try {
            const syncStatus = await getSyncStatus();
            if (syncStatus.length === 0) return true;

            const lastSync = syncStatus.reduce((latest, s) => {
                return s.lastSynced > (latest || new Date(0)) ? s.lastSynced : latest;
            }, null as Date | null);

            if (!lastSync) return true;

            // Smart caching: só sincroniza se passou mais de 5 minutos
            const intervalAgo = new Date(Date.now() - SYNC_INTERVAL_MS);
            return lastSync < intervalAgo;
        } catch {
            return true;
        }
    }, []);

    // Pré-cacheia rotas via fetch (para Service Worker)
    const cacheRoutes = useCallback(async () => {
        const allRoutes = [...ROUTES_TO_CACHE, ...STATIC_ASSETS];
        await Promise.allSettled(
            allRoutes.map(route =>
                fetch(route, {
                    credentials: 'include',
                    cache: 'reload'
                }).catch(() => null)
            )
        );
    }, []);

    // Pré-cacheia bundles JS via Next.js router.prefetch()
    const prefetchBundles = useCallback(async () => {
        console.log('[InitialSync] 📦 Pré-cacheando bundles JS via router.prefetch()...');

        for (const page of PAGES_TO_PREFETCH) {
            try {
                router.prefetch(page);
            } catch (err) {
                console.warn(`[InitialSync] Erro ao prefetch ${page}:`, err);
            }
        }

    }, [router]);

    // Função principal de sincronização com batched requests
    const syncAllData = useCallback(async () => {
        if (!isOfflineStorageAvailable()) {
            console.warn('[InitialSync] IndexedDB não disponível');
            return;
        }

        const userRole = session?.user?.role;
        setIsVisible(true);
        setIsClosing(false);
        setSyncError(null);

        try {
            // Cache de rotas e prefetch de bundles não dependem um do outro.
            setProgress(p => ({ ...p, routes: 'syncing' }));
            setProgress(p => ({ ...p, bundles: 'syncing' }));
            const cacheWork = Promise.allSettled([cacheRoutes(), prefetchBundles()]).then(
                ([routesResult, bundlesResult]) => {
                    setProgress(p => ({
                        ...p,
                        routes: routesResult.status === 'fulfilled' ? 'done' : 'error',
                        bundles: bundlesResult.status === 'fulfilled' ? 'done' : 'error',
                    }));
                }
            );

            // 3. DADOS DO USUÁRIO
            setProgress(p => ({ ...p, user: 'syncing' }));
            try {
                const userData = await apiGet<Parameters<typeof syncUserToOffline>[0] & { id?: string }>('/api/me');
                if (userData) {
                    // 🔐 Initialize encryption BEFORE syncing data
                    if (userData.id) {
                        const owner = localStorage.getItem('dexie_crypto_user_id');
                        if (owner && owner !== userData.id) {
                            await clearDexieCrypto();
                            await clearAllOfflineData();
                        }
                        await initDexieCrypto(userData.id);
                        console.log('[InitialSync] 🔐 Encryption initialized for offline data');
                    }
                    await syncUserToOffline(userData);
                }
                setProgress(p => ({ ...p, user: 'done' }));
            } catch (err) {
                console.error('[InitialSync] ❌ Erro ao carregar usuário:', err);
                setProgress(p => ({ ...p, user: 'error' }));
            }

            // 4-5. CLIENTES E EXERCÍCIOS são independentes após inicializar a chave.
            let clientsList: Awaited<ReturnType<typeof listClients>> = [];
            let clientsSyncSucceeded = userRole === 'CLIENT';
            let exercisesSyncPromise: Promise<void> = Promise.resolve();
            if (userRole !== 'CLIENT') {
                setProgress(p => ({ ...p, clients: 'syncing', exercises: 'syncing' }));
                exercisesSyncPromise = (async () => {
                    try {
                        const exercises = await loadAllPages((skip, limit) =>
                            listExerciseTemplates({ limit, skip })
                        );
                        await syncExercisesToOffline(exercises, { replaceAll: true });
                        setProgress(p => ({ ...p, exercises: 'done' }));
                    } catch (err) {
                        console.error('[InitialSync] ❌ Erro ao sincronizar exercícios:', err);
                        setProgress(p => ({ ...p, exercises: 'error' }));
                    }
                })();

                try {
                        const clients = await loadAllPages((skip, limit) =>
                            listClients({ noStats: true, limit, skip })
                        );
                        await syncClientsToOffline(clients, { replaceAll: true });
                        clientsList = clients;
                        clientsSyncSucceeded = true;
                        setProgress(p => ({ ...p, clients: 'done' }));
                } catch (err) {
                    console.error('[InitialSync] ❌ Erro ao sincronizar clientes:', err);
                    setProgress(p => ({ ...p, clients: 'error' }));
                }
            } else {
                setProgress(p => ({ ...p, clients: 'done', exercises: 'done' }));
            }

            // 6. TAREFAS - com batched parallel requests
            const tasksSyncPromise = (async () => {
            setProgress(p => ({ ...p, tasks: 'syncing' }));
            try {
                type SyncedTaskList = Awaited<ReturnType<typeof listClientTasks>>;
                let allTasks: SyncedTaskList = [];

                if (userRole === 'CLIENT') {
                    allTasks = await loadAllPages(async (skip, limit) => {
                        const tasksData = await apiGet<SyncedTaskList | { items?: SyncedTaskList; tasks?: SyncedTaskList }>(`/api/my-tasks/sync?limit=${limit}&skip=${skip}`);
                        return Array.isArray(tasksData) ? tasksData : (tasksData?.items || tasksData?.tasks || []);
                    });
                } else {
                    if (!clientsSyncSucceeded) {
                        throw new Error('A lista completa de clientes não foi carregada; tarefas offline preservadas.');
                    }
                    // Uma consulta em lote substitui uma chamada HTTP por cliente.
                    allTasks = await listClientTasksForClients(clientsList.map(client => client.id));
                }

                {
                    // Uma consulta em lote substitui uma chamada HTTP por tarefa.
                    const allTaskExercises = allTasks.length > 0
                        ? await listTaskExercisesForTasks(allTasks.map(task => task.id))
                        : [];

                    await syncTasksToOffline(allTasks, { replaceAll: true });
                    await syncTaskExercisesToOffline(allTaskExercises, { replaceAll: true });
                }
                setProgress(p => ({ ...p, tasks: 'done' }));
            } catch (err) {
                console.error('[InitialSync] ❌ Erro ao sincronizar tarefas:', err);
                setProgress(p => ({ ...p, tasks: 'error' }));
            }
            })();

            // 7. AVALIAÇÕES - janela offline limitada, persistida em lotes
            const assessmentsSyncPromise = (async () => {
            setProgress(p => ({ ...p, assessments: 'syncing' }));
            try {
                if (userRole === 'CLIENT') {
                    const recentAssessments = await listMyAssessments(OFFLINE_ASSESSMENT_HISTORY_PER_CLIENT);
                    await syncAssessmentsToOffline(recentAssessments, {
                        replaceAll: true,
                        totalCount: recentAssessments.length,
                    });
                } else if (userRole === 'PROVIDER' && clientsList.length > 0) {
                    const clientIds = [...new Set(clientsList.map(client => client.id))];
                    let totalSyncedAssessments = 0;
                    for (let index = 0; index < clientIds.length; index += 100) {
                        const clientBatch = clientIds.slice(index, index + 100);
                        const recentAssessments = await listClientAssessmentsForClients(clientBatch);
                        totalSyncedAssessments += recentAssessments.length;
                        await syncAssessmentsToOffline(recentAssessments, {
                            replaceClientIds: clientBatch,
                            totalCount: totalSyncedAssessments,
                        });
                    }
                }
                setProgress(p => ({ ...p, assessments: 'done' }));
            } catch (err) {
                console.error('[InitialSync] ❌ Erro ao sincronizar avaliações:', err);
                setProgress(p => ({ ...p, assessments: 'error' }));
            }
            })();

            // 8. FEEDBACK THREADS
            const feedbackSyncPromise = (async () => {
            setProgress(p => ({ ...p, feedback: 'syncing' }));
            let allThreads: Awaited<ReturnType<typeof listFeedbackThreads>> | null = null;
            try {
                const threads = await loadAllPages((skip, limit) =>
                    listFeedbackThreadsPage({ limit, skip })
                );
                allThreads = threads;
                setProgress(p => ({ ...p, feedback: 'done' }));
            } catch (err) {
                console.error('[InitialSync] ❌ Erro ao sincronizar feedback:', err);
                setProgress(p => ({ ...p, feedback: 'error' }));
            }
            return allThreads;
            })();

            // 9. HEATMAPS - com batched parallel requests
            const heatmapsSyncPromise = (async () => {
            setProgress(p => ({ ...p, heatmaps: 'syncing' }));
            try {
                type SyncedHeatmap = Parameters<typeof syncClientHeatmapToOffline>[1];
                if (userRole === 'CLIENT') {
                    try {
                        const heatmapData = await apiGet<SyncedHeatmap>('/api/my-heatmap');
                        await syncClientHeatmapToOffline(0, heatmapData);
                    } catch {
                        // Cliente pode não ter dados de heatmap
                    }
                } else if (userRole === 'PROVIDER' && clientsList.length > 0) {
                    const heatmaps = await listClientHeatmaps(clientsList.map(client => client.id));
                    await Promise.all(heatmaps.map(({ clientId, snapshot }) =>
                        syncClientHeatmapToOffline(clientId, snapshot as SyncedHeatmap)
                    ));
                }
                setProgress(p => ({ ...p, heatmaps: 'done' }));
            } catch (err) {
                console.error('[InitialSync] ❌ Erro ao sincronizar heatmaps:', err);
                setProgress(p => ({ ...p, heatmaps: 'error' }));
            }
            })();

            const calendarSyncPromise = (async () => {
                setProgress(p => ({ ...p, calendar: 'syncing' }));
                try {
                    const now = new Date();
                    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
                    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0);
                    const startDate = startOfMonth.toISOString().split('T')[0];
                    const endDate = endOfMonth.toISOString().split('T')[0];
                    type SyncedCalendarDays = Parameters<typeof syncCalendarToOffline>[0];
                    const calendarData = await apiGet<{ data?: { days?: SyncedCalendarDays }; days?: SyncedCalendarDays }>(`/api/calendar?startDate=${startDate}&endDate=${endDate}`);
                    const days = calendarData?.data?.days || calendarData?.days || [];
                    if (days.length > 0) {
                        await syncCalendarToOffline(days);
                        console.log(`[InitialSync] 📅 Calendar synced: ${days.length} days`);
                    }
                    setProgress(p => ({ ...p, calendar: 'done' }));
                } catch (err) {
                    console.error('[InitialSync] ❌ Erro ao sincronizar calendário:', err);
                    setProgress(p => ({ ...p, calendar: 'error' }));
                }
            })();

            // 10. MENSAGENS DE CADA THREAD - com batched parallel requests
            const allThreads = await feedbackSyncPromise;
            if (allThreads === null) {
                setProgress(p => ({ ...p, messages: 'error' }));
            } else if (allThreads.length > 0) {
                setProgress(p => ({ ...p, messages: 'syncing' }));
                try {
                    const threadMessages = await listFeedbackMessagesForThreads(allThreads.map(thread => thread.id));
                    await syncFeedbackThreadsToOffline(allThreads, { replaceAll: true });
                    await mapWithConcurrency(threadMessages, 3, ({ threadId, messages }) =>
                        syncFeedbackMessagesToOffline(threadId, messages)
                    );
                    setProgress(p => ({ ...p, messages: 'done' }));
                } catch (err) {
                    console.error('[InitialSync] ❌ Erro ao sincronizar mensagens:', err);
                    setProgress(p => ({ ...p, messages: 'error' }));
                }
            } else {
                await syncFeedbackThreadsToOffline([], { replaceAll: true });
                setProgress(p => ({ ...p, messages: 'done' }));
            }

            await Promise.all([
                tasksSyncPromise,
                assessmentsSyncPromise,
                heatmapsSyncPromise,
                calendarSyncPromise,
                exercisesSyncPromise,
            ]);

            // Mantém o status até terminar o cache de rotas, iniciado em paralelo.
            await cacheWork;

            // Mantém o breve estado de sucesso visível e libera o conteúdo em seguida.
            setTimeout(() => closeWithAnimation(), 1800);

        } catch (error) {
            console.error('[InitialSync] Erro na sincronização:', error);
            setSyncError('Erro ao sincronizar dados');
            setTimeout(() => closeWithAnimation(), 5000);
        }
    }, [session, cacheRoutes, prefetchBundles, closeWithAnimation]);

    // Trigger sync quando o usuário loga
    useEffect(() => {
        if (status !== 'authenticated' || !session?.user || !isOnline) return;
        if (hasTriggeredSync.current) return;

        const runSync = async () => {
            if (!tryAcquireOfflineDataSyncLock()) return;
            try {
                const needsSync = await shouldSync();
                if (needsSync) {
                    hasTriggeredSync.current = true;
                    await syncAllData();
                }
            } finally {
                releaseOfflineDataSyncLock();
            }
        };

        runSync();
    }, [status, session, isOnline, shouldSync, syncAllData]);

    // Reset sync flag quando o usuário desloga
    useEffect(() => {
        if (status === 'unauthenticated') {
            hasTriggeredSync.current = false;
        }
    }, [status]);

    // Handler para dismiss com animação
    const handleDismiss = useCallback(() => {
        setIsClosing(true);
        setTimeout(() => {
            setIsDismissed(true);
            setIsClosing(false);
        }, 300);
    }, []);

    // Não mostra se offline, não visível ou dismissed
    if (!isOnline || !isVisible || isDismissed) {
        return null;
    }

    const progressItems = Object.entries(progress);
    const total = progressItems.length;
    const done = progressItems.filter(([, s]) => s === 'done').length;
    const errors = progressItems.filter(([, s]) => s === 'error').length;
    const isSyncing = progressItems.some(([, s]) => s === 'syncing');
    const percentage = Math.round((done / total) * 100);
    const allDone = done === total;
    const hasErrors = errors > 0;

    const STEP_LABELS: Record<string, { label: string; icon: string }> = {
        routes: { label: 'Rotas', icon: '🌐' },
        bundles: { label: 'Bundles', icon: '📦' },
        user: { label: 'Usuário', icon: '👤' },
        clients: { label: 'Clientes', icon: '👥' },
        exercises: { label: 'Exercícios', icon: '💪' },
        tasks: { label: 'Tarefas', icon: '📋' },
        assessments: { label: 'Avaliações', icon: '📊' },
        heatmaps: { label: 'Heatmaps', icon: '🔥' },
        feedback: { label: 'Feedback', icon: '💬' },
        messages: { label: 'Mensagens', icon: '✉️' },
    };

    // Widget compacto no canto inferior direito com safe-area
    return (
        <div
            className={`pointer-events-none fixed bottom-20 md:bottom-4 right-4 z-[60] hidden md:block transition-all duration-300 ${isClosing ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0 animate-in slide-in-from-bottom-4'
                }`}
            style={{ marginBottom: "env(safe-area-inset-bottom, 0px)" }}
        >
            {/* Widget Principal */}
            <div className={`pointer-events-auto relative overflow-hidden rounded-2xl border border-border bg-card shadow-xl transition-all duration-300 ${isExpanded ? 'w-80' : 'w-[min(12rem,calc(100vw-1rem))]'
                }`}>
                {/* Header - sempre visível */}
                <div className={`flex items-center ${isExpanded ? 'gap-3 px-4 py-3' : 'gap-2 px-2 py-1.5 sm:px-2.5'}`}>
                    {/* Ícone animado */}
                    <div className={`relative shrink-0 ${isExpanded ? 'h-8 w-8' : 'h-7 w-7'}`}>
                        {allDone ? (
                            <div className="w-full h-full rounded-full bg-emerald-500/10 flex items-center justify-center">
                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            </div>
                        ) : (
                            <div className="w-full h-full rounded-full bg-primary/10 flex items-center justify-center border border-primary/20">
                                <Loader2 className="h-4 w-4 text-primary animate-spin" />
                            </div>
                        )}
                    </div>

                    {/* Título e progresso */}
                    <div className="flex-1 min-w-0">
                        <p className={`flex min-w-0 items-center gap-1 text-xs font-medium text-foreground ${isExpanded ? '' : 'truncate text-[10px]'}`}>
                            <span className="truncate">{allDone ? (isExpanded ? '✓ Pronto para offline' : 'Pronto') : 'Sincronizando...'}</span>
                            {!isExpanded && <span className="shrink-0 text-[9px] font-bold tabular-nums text-muted-foreground">{percentage}%</span>}
                        </p>
                        {isExpanded && <div className="flex items-center gap-2 mt-1">
                            {/* Barra de progresso com shimmer */}
                            <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden relative">
                                <div
                                    className="h-full rounded-full transition-all duration-300 relative"
                                    style={{
                                        width: `${percentage}%`,
                                        background: hasErrors
                                            ? 'var(--destructive)'
                                            : allDone
                                                ? 'var(--success)'
                                                : 'var(--primary)'
                                    }}
                                >
                                    {/* Shimmer effect durante sync */}
                                    {isSyncing && !allDone && (
                                        <div className="absolute inset-0 overflow-hidden">
                                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
                                        </div>
                                    )}
                                </div>
                            </div>
                            <span className="text-[10px] font-bold text-muted-foreground tabular-nums">
                                {percentage}%
                            </span>
                        </div>}
                    </div>

                    {/* Botões de ação */}
                    <div className={`flex shrink-0 items-center ${isExpanded ? 'gap-1' : ''}`}>
                        {/* Expandir/Colapsar */}
                        <button
                            type="button"
                            aria-label={isExpanded ? 'Recolher detalhes da sincronização' : 'Expandir detalhes da sincronização'}
                            aria-expanded={isExpanded}
                            onClick={() => setIsExpanded(!isExpanded)}
                            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <svg className={`transition-transform ${isExpanded ? 'h-3.5 w-3.5 rotate-180' : 'h-3 w-3'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </button>
                        {/* Fechar */}
                        <button
                            type="button"
                            aria-label="Fechar status de sincronização"
                            onClick={handleDismiss}
                            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <svg className={isExpanded ? 'h-3.5 w-3.5' : 'h-3 w-3'} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>

                {/* Conteúdo expandido */}
                {isExpanded && (
                    <div id="initial-sync-details" className="px-4 pb-4 border-t border-border pt-3 animate-in fade-in duration-200">
                        {/* Grid de etapas */}
                        <div className="grid grid-cols-5 gap-1.5">
                            {progressItems.map(([key, stepStatus]) => {
                                const stepInfo = STEP_LABELS[key] || { label: key, icon: '📁' };
                                const isDone = stepStatus === 'done';
                                const isError = stepStatus === 'error';
                                const isStepSyncing = stepStatus === 'syncing';

                                return (
                                    <div
                                        key={key}
                                        className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-center ${isDone
                                            ? 'bg-emerald-500/10'
                                            : isError
                                                ? 'bg-destructive/10'
                                                : isStepSyncing
                                                    ? 'bg-primary/10'
                                                    : 'bg-muted/50'
                                            }`}
                                        title={stepInfo.label}
                                    >
                                        <span className={`text-sm ${isStepSyncing ? 'animate-pulse' : ''}`}>
                                            {isDone ? '✅' : isError ? '❌' : stepInfo.icon}
                                        </span>
                                        <span className={`text-[8px] leading-tight ${isDone ? 'text-emerald-500' : isError ? 'text-destructive' : isStepSyncing ? 'text-primary' : 'text-muted-foreground'
                                            }`}>
                                            {stepInfo.label}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Mensagem de erro se houver */}
                        {syncError && (
                            <p className="mt-2 text-[10px] text-destructive text-center">{syncError}</p>
                        )}

                        {/* Status */}
                        <p className="mt-2 text-[10px] text-muted-foreground text-center">
                            {allDone ? 'Sincronização completa!' : `${done}/${total} etapas`}
                        </p>
                    </div>
                )}

                {/* Barra de progresso colorida no fundo */}
                <div
                    className="absolute bottom-0 left-0 h-0.5 transition-all duration-300"
                    style={{
                        width: `${percentage}%`,
                        background: hasErrors
                            ? 'var(--destructive)'
                            : allDone
                                ? 'var(--success)'
                                : 'var(--primary)'
                    }}
                />
            </div>

            {/* CSS for shimmer animation */}
            <style jsx>{`
                @keyframes shimmer {
                    0% { transform: translateX(-100%); }
                    100% { transform: translateX(200%); }
                }
                .animate-shimmer {
                    animation: shimmer 1.5s infinite;
                }
            `}</style>
        </div>
    );
}

export default InitialSync;

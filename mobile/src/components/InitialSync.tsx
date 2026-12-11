import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Animated,
    Easing,
    TouchableOpacity,
    useWindowDimensions,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import api from '../lib/api';
import { readScopedCache, writeScopedCache } from '../lib/cache';

const SYNC_INTERVAL_MS = 5 * 60 * 1000;
const CONCURRENCY = 3;

type SyncStatus = 'pending' | 'syncing' | 'done' | 'error' | 'offline' | 'skipped' | 'idle';
type SyncResult = 'idle' | 'success' | 'partial' | 'offline';
type SyncProgress = {
    user: SyncStatus;
    clients: SyncStatus;
    tasks: SyncStatus;
    exercises: SyncStatus;
    assessments: SyncStatus;
    heatmap: SyncStatus;
    calendar: SyncStatus;
    threads: SyncStatus;
    gamification: SyncStatus;
    auxiliary: SyncStatus;
};
type SyncKey = keyof SyncProgress;
type SyncItem = { key: SyncKey; label: string; emoji: string };
type SyncJob = { key: SyncKey; run: () => Promise<void> };

const SYNC_ITEMS: SyncItem[] = [
    { key: 'user', label: 'Perfil', emoji: '👤' },
    { key: 'clients', label: 'Alunos', emoji: '👥' },
    { key: 'tasks', label: 'Treinos', emoji: '📋' },
    { key: 'exercises', label: 'Exercícios', emoji: '💪' },
    { key: 'assessments', label: 'Avaliações', emoji: '📊' },
    { key: 'heatmap', label: 'Heatmap', emoji: '🔥' },
    { key: 'calendar', label: 'Agenda', emoji: '📅' },
    { key: 'threads', label: 'Chat', emoji: '💬' },
    { key: 'gamification', label: 'Ranking', emoji: '🏆' },
    { key: 'auxiliary', label: 'Extra', emoji: '⚙️' },
];

function createProgress(status: SyncStatus): SyncProgress {
    return Object.fromEntries(SYNC_ITEMS.map(item => [item.key, status])) as SyncProgress;
}

function isStaleCacheResponse(response: { headers?: Record<string, unknown> }): boolean {
    const headers = response.headers as (Record<string, unknown> & { get?: (name: string) => unknown }) | undefined;
    const marker = headers?.get?.('x-alphafit-cache') ?? headers?.['x-alphafit-cache'];
    return String(marker || '').toLowerCase() === 'stale';
}

function localDate(value: Date): string {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

type Props = {
    visible: boolean;
    onComplete: () => void;
    user: { id?: string; role?: string } | null;
};

export default function InitialSync({ visible, onComplete, user }: Props) {
    const { theme } = useTheme();
    const { width } = useWindowDimensions();
    const styles = getStyles(theme, width);
    const visibleItems = useMemo(() => {
        if (user?.role === 'CLIENT') {
            return SYNC_ITEMS.filter(item => item.key !== 'clients' && item.key !== 'exercises');
        }
        if (user?.role === 'PROVIDER' || user?.role === 'ADMIN') {
            return SYNC_ITEMS.filter(item => item.key !== 'tasks' && item.key !== 'assessments');
        }
        return SYNC_ITEMS;
    }, [user?.role]);
    const [progress, setProgress] = useState<SyncProgress>(() => createProgress('idle'));
    const [result, setResult] = useState<SyncResult>('idle');
    const [isComplete, setIsComplete] = useState(false);
    const [isExpanded, setIsExpanded] = useState(true);
    const spinAnim = useRef(new Animated.Value(0)).current;
    const progressAnim = useRef(new Animated.Value(0)).current;
    const hasTriggered = useRef(false);
    const userIdRef = useRef(String(user?.id || ''));
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;

    useEffect(() => {
        const userId = String(user?.id || '');
        if (userIdRef.current !== userId) {
            userIdRef.current = userId;
            hasTriggered.current = false;
            setProgress(createProgress('idle'));
            setResult('idle');
            setIsComplete(false);
            setIsExpanded(true);
        }

        if (!visible) {
            hasTriggered.current = false;
            spinAnim.stopAnimation();
            spinAnim.setValue(0);
            return;
        }
        if (!userId || hasTriggered.current) return;

        hasTriggered.current = true;
        let cancelled = false;
        let closeTimer: ReturnType<typeof setTimeout> | undefined;

        Animated.loop(
            Animated.timing(spinAnim, {
                toValue: 1,
                duration: 1000,
                easing: Easing.linear,
                useNativeDriver: true,
            }),
        ).start();

        const finishSoon = (delay = 2600) => {
            closeTimer = setTimeout(() => {
                if (!cancelled) onCompleteRef.current();
            }, delay);
        };

        const updateItem = (key: SyncKey, status: SyncStatus) => {
            if (!cancelled) setProgress(current => ({ ...current, [key]: status }));
        };

        const requestFresh = async (path: string) => {
            const response = await api.get(path);
            if (isStaleCacheResponse(response)) throw new Error('STALE_CACHE_RESPONSE');
        };

        const synchronize = async () => {
            const lastSync = await readScopedCache<string>(userId, 'last-sync-timestamp').catch(() => null);
            const lastSyncAt = lastSync ? Number(lastSync) : 0;
            if (lastSyncAt > 0 && Date.now() - lastSyncAt < SYNC_INTERVAL_MS) {
                onCompleteRef.current();
                return;
            }

            const isClient = user?.role === 'CLIENT';
            const isProvider = user?.role === 'PROVIDER' || user?.role === 'ADMIN';
            const now = new Date();
            const start = localDate(new Date(now.getFullYear(), now.getMonth(), 1));
            const end = localDate(new Date(now.getFullYear(), now.getMonth() + 2, 0));
            const jobs: SyncJob[] = [
                { key: 'user', run: () => requestFresh('/me') },
                ...(isProvider ? [{ key: 'clients' as const, run: () => requestFresh('/clients?limit=50&withStats=false&statsMode=counts') }] : []),
                ...(isClient ? [{ key: 'tasks' as const, run: () => requestFresh('/my-tasks?includeExercises=true') }] : []),
                ...(isProvider ? [{ key: 'exercises' as const, run: () => requestFresh('/exercise-templates') }] : []),
                ...(isClient ? [{ key: 'assessments' as const, run: () => requestFresh('/my-assessments') }] : []),
                { key: 'heatmap', run: () => requestFresh(isClient ? '/my-heatmap?range=30' : '/provider/heatmap?range=30') },
                { key: 'calendar', run: () => requestFresh(`/training-sessions?startDate=${start}&endDate=${end}`) },
                { key: 'threads', run: () => requestFresh('/feedback/threads?limit=20&skip=0') },
                {
                    key: 'gamification',
                    run: async () => {
                        await Promise.all([requestFresh('/leaderboard'), requestFresh('/me/achievements')]);
                    },
                },
                {
                    key: 'auxiliary',
                    run: async () => {
                        await Promise.all([requestFresh('/todos?limit=20'), requestFresh('/me/daily-bonus')]);
                    },
                },
            ];

            const activeKeys = new Set(jobs.map(job => job.key));
            setProgress(current => Object.fromEntries(SYNC_ITEMS.map(item => [
                item.key,
                activeKeys.has(item.key) ? 'pending' : 'skipped',
            ])) as SyncProgress);
            setResult('idle');
            setIsComplete(false);

            const network = await NetInfo.fetch();
            if (network.isConnected === false) {
                jobs.forEach(job => updateItem(job.key, 'offline'));
                setResult('offline');
                finishSoon();
                return;
            }

            let failed = false;
            for (let index = 0; index < jobs.length; index += CONCURRENCY) {
                if (cancelled) return;
                const batch = jobs.slice(index, index + CONCURRENCY);
                await Promise.all(batch.map(async job => {
                    updateItem(job.key, 'syncing');
                    try {
                        await job.run();
                        updateItem(job.key, 'done');
                    } catch {
                        failed = true;
                        updateItem(job.key, 'error');
                    }
                }));
            }

            if (cancelled) return;
            if (!failed) {
                await writeScopedCache(userId, 'last-sync-timestamp', Date.now().toString()).catch(() => undefined);
                setResult('success');
                setIsComplete(true);
                setIsExpanded(false);
            } else {
                setResult('partial');
            }
            finishSoon(failed ? 3600 : 2200);
        };

        synchronize().catch(() => {
            if (cancelled) return;
            setProgress(current => Object.fromEntries(SYNC_ITEMS.map(item => [
                item.key,
                current[item.key] === 'skipped' ? 'skipped' : 'error',
            ])) as SyncProgress);
            setResult('partial');
            finishSoon(3600);
        });

        return () => {
            cancelled = true;
            if (closeTimer) clearTimeout(closeTimer);
            spinAnim.stopAnimation();
        };
    }, [visible, user?.id, user?.role, spinAnim]);

    useEffect(() => {
        const terminal = visibleItems.map(item => progress[item.key]).filter(status =>
            ['done', 'error', 'offline', 'skipped'].includes(status),
        ).length;
        Animated.timing(progressAnim, {
            toValue: terminal / Math.max(visibleItems.length, 1),
            duration: 280,
            useNativeDriver: false,
        }).start();
    }, [progress, progressAnim, visibleItems]);

    const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
    const progressWidth = progressAnim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
    if (!visible) return null;

    const visibleStatuses = visibleItems.map(item => progress[item.key]);
    const doneCount = visibleStatuses.filter(status => status === 'done').length;
    const errorCount = visibleStatuses.filter(status => status === 'error' || status === 'offline').length;
    const completedCount = visibleStatuses.filter(status => ['done', 'skipped', 'error', 'offline'].includes(status)).length;
    const percentage = Math.round((completedCount / Math.max(visibleItems.length, 1)) * 100);
    const title = result === 'success'
        ? 'Dados atualizados'
        : result === 'offline'
            ? 'Sem conexão'
            : result === 'partial'
                ? 'Atualização parcial'
                : 'Sincronizando dados';
    const footer = result === 'success'
        ? 'Dados online atualizados e disponíveis em cache.'
        : result === 'offline'
            ? 'Sem rede. O cache existente continua disponível.'
            : result === 'partial'
                ? `${doneCount} atualizadas; ${errorCount} pendentes. Tente novamente quando a conexão voltar.`
                : `${doneCount}/${visibleItems.length} categorias atualizadas`;

    return (
        <View style={styles.overlay}>
            <View style={[styles.container, !isExpanded && styles.containerCollapsed]}>
                <View style={styles.header}>
                    <View style={styles.headerLeft}>
                        {isComplete ? (
                            <View style={styles.iconCircleDone}><Feather name="check" size={16} color="#fff" /></View>
                        ) : (
                            <Animated.View style={[styles.iconCircleSync, { transform: [{ rotate: spin }] }]}>
                                <Feather name={result === 'offline' ? 'wifi-off' : 'refresh-cw'} size={16} color={theme.colors.primary} />
                            </Animated.View>
                        )}
                        <View style={styles.headerText}>
                            <Text style={styles.title}>{title}</Text>
                            <View style={styles.progressRow}>
                                <View style={styles.progressBackground}>
                                    <Animated.View style={[styles.progressIndicator, { width: progressWidth }]} />
                                </View>
                                <Text style={styles.percentageText}>{percentage}%</Text>
                            </View>
                        </View>
                    </View>
                    <TouchableOpacity onPress={() => setIsExpanded(value => !value)} style={styles.expandButton} accessibilityRole="button" accessibilityLabel="Expandir ou recolher detalhes da sincronização">
                        <Feather name={isExpanded ? 'chevron-down' : 'chevron-up'} size={18} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {isExpanded && (
                    <View style={styles.expandedContent}>
                        <View style={styles.grid}>
                            {visibleItems.map(item => {
                                const status = progress[item.key];
                                const icon = status === 'done' ? '✅'
                                    : status === 'error' ? '❌'
                                        : status === 'offline' ? '📴'
                                            : status === 'skipped' ? '—'
                                                : item.emoji;
                                return (
                                    <View key={item.key} style={[
                                        styles.gridItem,
                                        status === 'done' && styles.gridItemDone,
                                        status === 'syncing' && styles.gridItemSyncing,
                                        status === 'error' && styles.gridItemError,
                                        status === 'offline' && styles.gridItemOffline,
                                        status === 'skipped' && styles.gridItemSkipped,
                                    ]}>
                                        <Text style={[styles.itemEmoji, (status === 'pending' || status === 'idle') && { opacity: 0.3 }]}>{icon}</Text>
                                        <Text style={[
                                            styles.itemLabel,
                                            status === 'done' && styles.itemLabelDone,
                                            status === 'syncing' && styles.itemLabelSyncing,
                                            status === 'error' && styles.itemLabelError,
                                            status === 'offline' && styles.itemLabelOffline,
                                            (status === 'pending' || status === 'idle' || status === 'skipped') && { opacity: 0.5 },
                                        ]} numberOfLines={1}>{item.label}</Text>
                                    </View>
                                );
                            })}
                        </View>
                        <Text style={styles.footerStatus}>{footer}</Text>
                    </View>
                )}
            </View>
        </View>
    );
}

const getStyles = (theme: any, width: number) => StyleSheet.create({
    overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 100, zIndex: 9999 },
    container: { backgroundColor: theme.colors.surface, borderRadius: 20, padding: width < 600 ? 14 : 16, width: width * 0.92, maxWidth: width < 600 ? 520 : 420, borderWidth: 1, borderColor: theme.colors.border, shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 10 },
    containerCollapsed: { paddingBottom: 16 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    headerLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12 },
    iconCircleSync: { width: 36, height: 36, borderRadius: 18, backgroundColor: theme.colors.primary + '15', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: theme.colors.primary + '30' },
    iconCircleDone: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#22c55e', alignItems: 'center', justifyContent: 'center' },
    headerText: { flex: 1 },
    title: { fontSize: 16, fontWeight: '800', color: theme.colors.foreground },
    progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
    progressBackground: { flex: 1, height: 6, backgroundColor: theme.colors.surfaceMuted, borderRadius: 3, overflow: 'hidden' },
    progressIndicator: { height: '100%', backgroundColor: theme.colors.primary, borderRadius: 3 },
    percentageText: { fontSize: 10, fontWeight: '800', color: theme.colors.muted, minWidth: 25, textAlign: 'right' },
    expandButton: { padding: 8 },
    expandedContent: { marginTop: width < 600 ? 14 : 20, paddingTop: width < 600 ? 12 : 16, borderTopWidth: 1, borderTopColor: theme.colors.border },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: width < 600 ? 6 : 8, justifyContent: 'space-between' },
    gridItem: { width: width < 600 ? '20%' : '22%', aspectRatio: 1, backgroundColor: theme.colors.surfaceMuted, borderRadius: 10, alignItems: 'center', justifyContent: 'center', padding: 4 },
    gridItemDone: { backgroundColor: '#22c55e10', borderColor: '#22c55e30', borderWidth: 1 },
    gridItemSyncing: { backgroundColor: theme.colors.primary + '10', borderColor: theme.colors.primary + '30', borderWidth: 1 },
    gridItemError: { backgroundColor: theme.colors.danger + '10', borderColor: theme.colors.danger + '30', borderWidth: 1 },
    gridItemOffline: { backgroundColor: '#f59e0b10', borderColor: '#f59e0b30', borderWidth: 1 },
    gridItemSkipped: { opacity: 0.55 },
    itemEmoji: { fontSize: width < 600 ? 16 : 18, marginBottom: 4 },
    itemLabel: { fontSize: width < 600 ? 8 : 7, fontWeight: '800', color: theme.colors.muted, textAlign: 'center', textTransform: 'uppercase' },
    itemLabelDone: { color: '#22c55e' },
    itemLabelSyncing: { color: theme.colors.primary },
    itemLabelError: { color: theme.colors.danger },
    itemLabelOffline: { color: '#f59e0b' },
    footerStatus: { fontSize: 10, color: theme.colors.muted, textAlign: 'center', marginTop: 20, fontWeight: '700' },
});

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, TextInput, RefreshControl, AppState
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader, HeaderActionButton, LoadingScreenState } from '../components/ui';
import ChatConversationModal from '../components/ChatConversationModal';
import NewChatModal from '../components/NewChatModal';

type Message = {
    id: number;
    content: string;
    createdAt: string;
    isFromClient: boolean;
};

type Thread = {
    id: number;
    createdAt: string;
    client?: {
        id: number;
        name: string;
        avatarUrl?: string;
    };
    clientTask?: {
        id: number;
        title: string;
    };
    trainer?: {
        id: string;
        name: string;
    };
    messages?: Message[];
};

// @ts-ignore
export default function ChatScreen({ route, user }: { route?: any; user: any }) {
    const { theme } = useTheme();
    const navigation = useNavigation<any>();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const defaultSearch = route?.params?.searchQuery || '';
    const [threads, setThreads] = useState<Thread[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [search, setSearch] = useState(defaultSearch);
    const [filter, setFilter] = useState<'all' | 'pending' | 'replied'>('all');
    const [selectedThread, setSelectedThread] = useState<Thread | null>(null);
    const [showNewChat, setShowNewChat] = useState(false);
    const [usingCachedData, setUsingCachedData] = useState(false);
    const [refreshFailed, setRefreshFailed] = useState(false);
    const requestInFlight = useRef(false);
    const mounted = useRef(true);

    useEffect(() => {
        if (route?.params?.searchQuery) {
            setSearch(route.params.searchQuery);
        }
    }, [route?.params?.searchQuery]);

    useEffect(() => {
        const requestedThreadId = route?.params?.threadId;
        if (requestedThreadId == null || selectedThread) return;
        const target = threads.find(thread => String(thread.id) === String(requestedThreadId));
        if (target) setSelectedThread(target);
    }, [route?.params?.threadId, selectedThread, threads]);

    const fetchThreads = useCallback(async (showLoading = false, manual = false) => {
        if (requestInFlight.current) return;
        requestInFlight.current = true;
        if (showLoading && mounted.current) setLoading(true);
        if (manual && mounted.current) setRefreshing(true);
        try {
            const res = await api.get('/feedback/threads?limit=50&skip=0');

            // Helper to extract array from various wrappers
            let data: Thread[] = [];
            if (Array.isArray(res.data)) {
                data = res.data;
            } else if (res.data && Array.isArray(res.data.data)) {
                data = res.data.data;
            } else if (res.data && Array.isArray(res.data.threads)) { // potential key?
                data = res.data.threads;
            }

            const headers = res.headers as (Record<string, unknown> & { get?: (name: string) => unknown }) | undefined;
            const cacheMarker = headers?.get?.('x-alphafit-cache') ?? headers?.['x-alphafit-cache'];
            if (mounted.current) {
                setThreads(data);
                setUsingCachedData(String(cacheMarker || '').toLowerCase() === 'stale');
                setRefreshFailed(false);
            }
        } catch {
            // Keep the last loaded list visible when a refresh fails.
            if (mounted.current) setRefreshFailed(true);
        } finally {
            requestInFlight.current = false;
            if (mounted.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, []);

    useEffect(() => {
        mounted.current = true;
        void fetchThreads(true);
        const interval = setInterval(() => {
            if (AppState.currentState === 'active') void fetchThreads();
        }, 30_000);
        const appStateSubscription = AppState.addEventListener('change', state => {
            if (state === 'active') void fetchThreads();
        });

        return () => {
            mounted.current = false;
            clearInterval(interval);
            appStateSubscription.remove();
        };
    }, [fetchThreads]);

    const onRefresh = () => {
        void fetchThreads(false, true);
    };

    // Check if thread needs reply (last message was from client)
    const needsReply = (thread: Thread) => {
        const lastMessage = thread.messages?.[0];
        return lastMessage?.isFromClient === true;
    };

    // Stats
    const stats = useMemo(() => {
        const pending = threads.filter(t => needsReply(t)).length;
        return {
            total: threads.length,
            pending,
            replied: threads.length - pending,
        };
    }, [threads]);

    // Filtered threads
    const filteredThreads = useMemo(() => {
        return threads.filter(thread => {
            // Search match
            const searchMatch = !search.trim() ||
                thread.client?.name?.toLowerCase().includes(search.toLowerCase()) ||
                thread.clientTask?.title?.toLowerCase().includes(search.toLowerCase());

            // Status match
            const isPending = needsReply(thread);
            const statusMatch = filter === 'all' ||
                (filter === 'pending' && isPending) ||
                (filter === 'replied' && !isPending);

            return searchMatch && statusMatch;
        });
    }, [threads, search, filter]);

    // Format date
    const formatDate = (dateStr?: string) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffHours = diffMs / (1000 * 60 * 60);

        if (diffHours < 1) return 'Agora';
        if (diffHours < 24) return `${Math.floor(diffHours)}h`;
        if (diffHours < 48) return 'Ontem';
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
    };

    if (loading) {
        return <LoadingScreenState message="Carregando conversas..." />;
    }

    const handleThreadCreated = () => {
        void fetchThreads(true);
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Comunicação"
                title="Central de Chat"
                onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                bordered={navigation.canGoBack()}
                rightAction={
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={styles.realTimeBadge}>
                            <View style={styles.realTimeDot} />
                            <Text style={styles.realTimeText}>
                                {usingCachedData || refreshFailed ? 'Desatualizado' : '30 s'}
                            </Text>
                        </View>
                        <HeaderActionButton
                            icon="plus"
                            onPress={() => setShowNewChat(true)}
                            accessibilityLabel="Iniciar nova conversa"
                        />
                    </View>
                }
            />

            <ScrollView
                contentContainerStyle={getScrollContentStyle(true)}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={theme.colors.primary}
                    />
                }
            >
                {/* STATS */}
                <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                        <View style={[styles.statIcon, { backgroundColor: theme.colors.primary + '15' }]}>
                            <Feather name="message-square" size={18} color={theme.colors.primary} />
                        </View>
                        <View>
                            <Text style={styles.statValue}>{stats.total}</Text>
                            <Text style={styles.statLabel}>Conversas</Text>
                        </View>
                    </View>
                    <View style={[styles.statCard, { borderColor: '#f59e0b30', backgroundColor: '#f59e0b08' }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#f59e0b15' }]}>
                            <Feather name="alert-circle" size={18} color="#f59e0b" />
                        </View>
                        <View>
                            <Text style={styles.statValue}>{stats.pending}</Text>
                            <Text style={styles.statLabel}>Pendentes</Text>
                        </View>
                    </View>
                    <View style={[styles.statCard, { borderColor: theme.colors.success + '30', backgroundColor: theme.colors.success + '08' }]}>
                        <View style={[styles.statIcon, { backgroundColor: theme.colors.success + '15' }]}>
                            <Feather name="check-circle" size={18} color={theme.colors.success} />
                        </View>
                        <View>
                            <Text style={styles.statValue}>{stats.replied}</Text>
                            <Text style={styles.statLabel}>OK</Text>
                        </View>
                    </View>
                </View>

                {/* SEARCH & FILTER */}
                <View style={styles.searchSection}>
                    <View style={styles.searchInputContainer}>
                        <Feather name="search" size={18} color={theme.colors.muted} style={styles.searchIcon} />
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Buscar conversa..."
                            placeholderTextColor={theme.colors.muted}
                            value={search}
                            onChangeText={setSearch}
                        />
                    </View>

                    <View style={styles.filterRow}>
                        {(['all', 'pending', 'replied'] as const).map((status) => (
                            <TouchableOpacity
                                key={status}
                                style={[
                                    styles.filterPill,
                                    filter === status && styles.filterPillActive
                                ]}
                                onPress={() => setFilter(status)}
                            >
                                <Text style={[
                                    styles.filterPillText,
                                    filter === status && styles.filterPillTextActive
                                ]}>
                                    {status === 'all' ? 'Todas' : status === 'pending' ? 'Pendentes' : 'Resp.'}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* THREADS */}
                {threads.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Feather name="message-square" size={48} color={theme.colors.muted} />
                        <Text style={styles.emptyTitle}>Nenhuma conversa</Text>
                        <Text style={styles.emptySubtitle}>
                            Inicie um feedback com um aluno ou cliente.
                        </Text>
                    </View>
                ) : filteredThreads.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyTitle}>Nenhum resultado</Text>
                        <Text style={styles.emptySubtitle}>Ajuste a busca ou filtros.</Text>
                    </View>
                ) : (
                    <View style={styles.threadsList}>
                        {filteredThreads.map((thread) => {
                            const lastMessage = thread.messages?.[0];
                            const isPending = needsReply(thread);

                            return (
                                <TouchableOpacity key={thread.id} style={styles.threadCard} activeOpacity={0.7} onPress={() => setSelectedThread(thread)}>
                                    {/* Avatar */}
                                    <View style={styles.threadAvatar}>
                                        <Text style={styles.threadAvatarText}>
                                            {thread.client?.name?.charAt(0)?.toUpperCase() || '?'}
                                        </Text>
                                    </View>

                                    {/* Content */}
                                    <View style={styles.threadContent}>
                                        <View style={styles.threadHeader}>
                                            <Text style={styles.threadName} numberOfLines={1}>
                                                {thread.client?.name || 'Aluno'}
                                            </Text>
                                            <View style={styles.threadMeta}>
                                                <Feather name="clock" size={10} color={theme.colors.muted} />
                                                <Text style={styles.threadTime}>
                                                    {formatDate(lastMessage?.createdAt)}
                                                </Text>
                                            </View>
                                        </View>

                                        <Text style={styles.threadTask} numberOfLines={1}>
                                            {thread.clientTask?.title || 'Treino'}
                                        </Text>

                                        <View style={styles.threadFooter}>
                                            <Text style={styles.threadPreview} numberOfLines={1}>
                                                {lastMessage?.content
                                                    ? lastMessage.content.length > 40
                                                        ? lastMessage.content.slice(0, 40) + '...'
                                                        : lastMessage.content
                                                    : 'Sem mensagens'}
                                            </Text>
                                            {isPending && (
                                                <View style={styles.pendingBadge}>
                                                    <Feather name="alert-circle" size={10} color="#f59e0b" />
                                                </View>
                                            )}
                                        </View>
                                    </View>

                                    <Feather name="chevron-right" size={16} color={theme.colors.muted} />
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}
            </ScrollView>

            {/* Chat Conversation Modal */}
            <ChatConversationModal
                visible={!!selectedThread}
                thread={selectedThread}
                onClose={() => setSelectedThread(null)}
                onMessageSent={() => fetchThreads()}
            />

            {/* New Chat Modal */}
            <NewChatModal
                visible={showNewChat}
                onClose={() => setShowNewChat(false)}
                onThreadCreated={handleThreadCreated}
                user={user}
            />
        </SafeAreaView>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: theme.spacing.l,
        paddingVertical: theme.spacing.m,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    eyebrow: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.primary,
        letterSpacing: 1,
        marginBottom: 4,
    },
    addButton: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        ...theme.typography.h1,
        color: theme.colors.foreground,
    },
    realTimeBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: theme.colors.success + '15',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 99,
    },
    realTimeDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: theme.colors.success,
    },
    realTimeText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.success,
    },
    scrollContent: {
        padding: theme.spacing.m,
        paddingBottom: 100,
    },
    statsRow: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: theme.spacing.m,
    },
    statCard: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 10,
    },
    statIcon: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    statLabel: {
        fontSize: 9,
        color: theme.colors.muted,
    },
    searchSection: {
        gap: 12,
        marginBottom: theme.spacing.m,
    },
    searchInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 12,
    },
    searchIcon: {
        marginRight: 8,
    },
    searchInput: {
        flex: 1,
        height: 44,
        color: theme.colors.foreground,
        fontSize: 14,
    },
    filterRow: {
        flexDirection: 'row',
        gap: 8,
    },
    filterPill: {
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: theme.borderRadius.lg,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    filterPillActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    filterPillText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
    filterPillTextActive: {
        color: theme.colors.primaryForeground,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 60,
    },
    emptyTitle: {
        ...theme.typography.h2,
        color: theme.colors.foreground,
        marginTop: 16,
    },
    emptySubtitle: {
        ...theme.typography.body,
        color: theme.colors.muted,
        textAlign: 'center',
        marginTop: 8,
    },
    threadsList: {
        gap: 10,
    },
    threadCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 12,
        gap: 12,
    },
    threadAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    threadAvatarText: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    threadContent: {
        flex: 1,
    },
    threadHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 2,
    },
    threadName: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        flex: 1,
    },
    threadMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    threadTime: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    threadTask: {
        fontSize: 12,
        color: theme.colors.muted,
        marginBottom: 4,
    },
    threadFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    threadPreview: {
        fontSize: 11,
        color: theme.colors.muted + '90',
        flex: 1,
    },
    pendingBadge: {
        backgroundColor: '#f59e0b15',
        padding: 4,
        borderRadius: 6,
    },
});

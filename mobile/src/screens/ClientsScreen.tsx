import React, { useEffect, useMemo, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, TextInput, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader, HeaderActionButton, LoadingScreenState, InlineErrorBanner } from '../components/ui';
import ClientFormModal from '../components/ClientFormModal';
import ClientDetailModal from '../components/ClientDetailModal';
import { extractApiList } from '../lib/apiResponse';

const CLIENT_PAGE_SIZE = 100;

type Client = {
    id: number;
    name: string;
    email?: string;
    phone?: string;
    active: boolean;
    createdAt: string;
    avatarUrl?: string;
    taskStats?: {
        total: number;
        done: number;
    };
};

export default function ClientsScreen() {
    const { theme } = useTheme();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMoreClients, setHasMoreClients] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
    const [showFormModal, setShowFormModal] = useState(false);
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);

    useEffect(() => {
        fetchClients();
    }, []);

    const fetchClients = async (reset = true) => {
        if (!reset && loadingMore) return;
        const showInitialLoading = reset && clients.length === 0;
        if (showInitialLoading) setLoading(true);
        if (reset) setLoadError(null);
        else setLoadingMore(true);

        try {
            const skip = reset ? 0 : clients.length;
            const res = await api.get(`/clients?withStats=true&limit=${CLIENT_PAGE_SIZE}&skip=${skip}`);
            const data = extractApiList<Client>(res.data);
            setClients((current) => reset ? data : [...current, ...data]);
            setHasMoreClients(data.length === CLIENT_PAGE_SIZE);
        } catch {
            setLoadError('Não foi possível carregar os alunos. Verifique a conexão e tente novamente.');
        } finally {
            if (showInitialLoading) setLoading(false);
            setLoadingMore(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchClients();
    };

    // Filtered clients
    const filteredClients = useMemo(() => {
        let result = clients;

        // Status filter
        if (statusFilter !== 'all') {
            result = result.filter(c => statusFilter === 'active' ? c.active : !c.active);
        }

        // Search filter
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            result = result.filter(c =>
                c.name.toLowerCase().includes(q) ||
                (c.email && c.email.toLowerCase().includes(q)) ||
                (c.phone && c.phone.includes(q))
            );
        }

        return result;
    }, [clients, statusFilter, searchQuery]);

    // Stats
    const totalClients = clients.length;
    const activeClients = useMemo(() => clients.filter(c => c.active).length, [clients]);
    const avgCompletion = useMemo(() => {
        const withStats = clients.filter(c => c.taskStats && c.taskStats.total > 0);
        if (withStats.length === 0) return 0;
        const sum = withStats.reduce((acc, c) => {
            const pct = c.taskStats!.total > 0 ? c.taskStats!.done / c.taskStats!.total : 0;
            return acc + pct;
        }, 0);
        return Math.round((sum / withStats.length) * 100);
    }, [clients]);

    if (loading) {
        return <LoadingScreenState message="Carregando alunos..." />;
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Gestão de Alunos"
                title="Clientes"
                rightAction={
                    <HeaderActionButton
                        icon="user-plus"
                        onPress={() => setShowFormModal(true)}
                        accessibilityLabel="Cadastrar aluno"
                    />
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
                {loadError && (
                    <InlineErrorBanner message={loadError} onRetry={() => fetchClients(true)} />
                )}

                {/* STATS BAR */}
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.statsRow}
                >
                    <View style={styles.statCard}>
                        <Text style={styles.statValue}>{totalClients}</Text>
                        <Text style={styles.statLabel}>Total</Text>
                    </View>
                    <View style={styles.statCard}>
                        <Text style={[styles.statValue, { color: theme.colors.success }]}>{activeClients}</Text>
                        <Text style={styles.statLabel}>Ativos</Text>
                    </View>
                    <View style={styles.statCard}>
                        <Text style={[styles.statValue, { color: theme.colors.muted }]}>{totalClients - activeClients}</Text>
                        <Text style={styles.statLabel}>Inativos</Text>
                    </View>
                    <View style={styles.statCard}>
                        <Text style={[styles.statValue, { color: '#38bdf8' }]}>{avgCompletion}%</Text>
                        <Text style={styles.statLabel}>Conclusão</Text>
                    </View>
                </ScrollView>

                {/* SEARCH & FILTER */}
                <View style={styles.searchSection}>
                    <View style={styles.searchInputContainer}>
                        <Feather name="search" size={18} color={theme.colors.muted} style={styles.searchIcon} />
                        <TextInput
                            style={styles.searchInput}
                            placeholder="Buscar cliente..."
                            placeholderTextColor={theme.colors.muted}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityRole="button" accessibilityLabel="Limpar pesquisa">
                                <Feather name="x" size={18} color={theme.colors.muted} />
                            </TouchableOpacity>
                        )}
                    </View>

                    {/* Status Filter Pills */}
                    <View style={styles.filterRow}>
                        {(['all', 'active', 'inactive'] as const).map((status) => (
                            <TouchableOpacity
                                key={status}
                                style={[
                                    styles.filterPill,
                                    statusFilter === status && styles.filterPillActive
                                ]}
                                onPress={() => setStatusFilter(status)}
                            >
                                <Text style={[
                                    styles.filterPillText,
                                    statusFilter === status && styles.filterPillTextActive
                                ]}>
                                    {status === 'all' ? 'Todos' : status === 'active' ? 'Ativos' : 'Inativos'}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* CLIENT CARDS */}
                {filteredClients.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Feather name="users" size={48} color={theme.colors.muted} />
                        <Text style={styles.emptyTitle}>Nenhum cliente encontrado</Text>
                        <Text style={styles.emptySubtitle}>
                            {clients.length === 0
                                ? 'Cadastre seu primeiro cliente para começar.'
                                : 'Ajuste a busca ou filtros para ver mais resultados.'
                            }
                        </Text>
                    </View>
                ) : (
                    <View style={styles.clientsGrid}>
                        {filteredClients.map((client) => {
                            const total = client.taskStats?.total ?? 0;
                            const done = client.taskStats?.done ?? 0;
                            const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                            return (
                                <TouchableOpacity key={client.id} style={styles.clientCard} activeOpacity={0.7} onPress={() => setSelectedClient(client)}>
                                    {/* Header */}
                                    <View style={styles.clientHeader}>
                                        <View style={styles.clientAvatarRow}>
                                            <View style={styles.clientAvatar}>
                                                <Text style={styles.clientAvatarText}>
                                                    {client.name?.charAt(0)?.toUpperCase() || '?'}
                                                </Text>
                                            </View>
                                            <View style={styles.clientInfo}>
                                                <Text style={styles.clientName} numberOfLines={1}>{client.name}</Text>
                                                <Text style={styles.clientSince}>
                                                    Desde {new Date(client.createdAt).toLocaleDateString('pt-BR')}
                                                </Text>
                                            </View>
                                        </View>
                                        <View style={[
                                            styles.statusBadge,
                                            client.active ? styles.statusActive : styles.statusInactive
                                        ]}>
                                            <Text style={[
                                                styles.statusText,
                                                client.active ? styles.statusTextActive : styles.statusTextInactive
                                            ]}>
                                                {client.active ? 'Ativo' : 'Inativo'}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Contact Info */}
                                    <View style={styles.contactInfo}>
                                        {client.email && (
                                            <View style={styles.contactRow}>
                                                <Feather name="mail" size={14} color={theme.colors.muted} />
                                                <Text style={styles.contactText} numberOfLines={1}>{client.email}</Text>
                                            </View>
                                        )}
                                        {client.phone && (
                                            <View style={styles.contactRow}>
                                                <Feather name="phone" size={14} color={theme.colors.muted} />
                                                <Text style={styles.contactText}>{client.phone}</Text>
                                            </View>
                                        )}
                                    </View>

                                    {/* Progress */}
                                    {total > 0 ? (
                                        <View style={styles.progressSection}>
                                            <View style={styles.progressHeader}>
                                                <Text style={styles.progressLabel}>{done}/{total} tarefas</Text>
                                                <Text style={styles.progressValue}>{pct}%</Text>
                                            </View>
                                            <View style={styles.progressBar}>
                                                <View style={[styles.progressFill, { width: `${pct}%` }]} />
                                            </View>
                                        </View>
                                    ) : (
                                        <View style={styles.noTasksBox}>
                                            <Text style={styles.noTasksText}>Sem tarefas ainda</Text>
                                        </View>
                                    )}

                                    {/* Actions hint */}
                                    <View style={styles.cardFooter}>
                                        <Feather name="chevron-right" size={16} color={theme.colors.muted} />
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}

                {hasMoreClients && (
                    <TouchableOpacity
                        style={styles.loadMoreButton}
                        onPress={() => fetchClients(false)}
                        disabled={loadingMore}
                        accessibilityRole="button"
                        accessibilityLabel="Carregar mais alunos"
                    >
                        {loadingMore ? (
                            <ActivityIndicator size="small" color={theme.colors.primary} />
                        ) : (
                            <Text style={styles.loadMoreText}>Carregar mais alunos</Text>
                        )}
                    </TouchableOpacity>
                )}
            </ScrollView>

            {/* Client Form Modal */}
            <ClientFormModal
                visible={showFormModal}
                onClose={() => setShowFormModal(false)}
                onCreated={() => {
                    fetchClients();
                    setShowFormModal(false);
                }}
            />

            {/* Client Detail Modal */}
            <ClientDetailModal
                visible={!!selectedClient}
                client={selectedClient}
                onClose={() => setSelectedClient(null)}
                onUpdated={() => {
                    fetchClients();
                }}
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
    title: {
        ...theme.typography.h1,
        color: theme.colors.foreground,
    },
    addButton: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        padding: theme.spacing.m,
        paddingBottom: 100,
    },
    statsRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: theme.spacing.m,
    },
    statCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingVertical: 12,
        paddingHorizontal: 16,
        minWidth: 80,
        alignItems: 'center',
    },
    statValue: {
        fontSize: 20,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    statLabel: {
        fontSize: 10,
        color: theme.colors.muted,
        marginTop: 2,
    },
    searchSection: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    searchInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: theme.borderRadius.lg,
        paddingHorizontal: 12,
        marginBottom: 12,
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
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 99,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: 'transparent',
    },
    filterPillActive: {
        borderColor: theme.colors.success,
        backgroundColor: theme.colors.success + '15',
    },
    filterPillText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
    filterPillTextActive: {
        color: theme.colors.success,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 60,
    },
    errorNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.danger,
        backgroundColor: theme.colors.danger + '12',
    },
    errorNoticeText: {
        flex: 1,
        fontSize: 13,
        color: theme.colors.foreground,
    },
    loadMoreButton: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 44,
        marginTop: theme.spacing.m,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    loadMoreText: {
        color: theme.colors.primary,
        fontSize: 14,
        fontWeight: '600',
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
        paddingHorizontal: 20,
    },
    clientsGrid: {
        gap: 12,
    },
    clientCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
    },
    clientHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    clientAvatarRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    clientAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    clientAvatarText: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    clientInfo: {
        flex: 1,
    },
    clientName: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    clientSince: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 99,
    },
    statusActive: {
        backgroundColor: theme.colors.success + '20',
    },
    statusInactive: {
        backgroundColor: theme.colors.muted + '20',
    },
    statusText: {
        fontSize: 10,
        fontWeight: '600',
    },
    statusTextActive: {
        color: theme.colors.success,
    },
    statusTextInactive: {
        color: theme.colors.muted,
    },
    contactInfo: {
        gap: 6,
        marginBottom: 12,
    },
    contactRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    contactText: {
        fontSize: 12,
        color: theme.colors.muted,
        flex: 1,
    },
    progressSection: {
        backgroundColor: theme.colors.surfaceMuted + '60',
        borderRadius: theme.borderRadius.lg,
        padding: 12,
    },
    progressHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    progressLabel: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    progressValue: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    progressBar: {
        height: 6,
        backgroundColor: theme.colors.border,
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        backgroundColor: theme.colors.success,
        borderRadius: 3,
    },
    noTasksBox: {
        backgroundColor: theme.colors.surfaceMuted + '60',
        borderRadius: theme.borderRadius.lg,
        padding: 12,
        alignItems: 'center',
    },
    noTasksText: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    cardFooter: {
        alignItems: 'flex-end',
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
});

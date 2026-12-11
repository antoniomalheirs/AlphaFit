import React, { useEffect, useMemo, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, RefreshControl, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader, HeaderActionButton, LoadingScreenState } from '../components/ui';
import TaskFormModal from '../components/TaskFormModal';
import TaskDetailModal from '../components/TaskDetailModal';
import TaskExercisesModal from '../components/TaskExercisesModal';
import ClientPickerModal from '../components/ClientPickerModal';
import { extractApiList, extractApiPage } from '../lib/apiResponse';

type Client = {
    id: number;
    name: string;
};

type Task = {
    id: number;
    title: string;
    description?: string;
    trainingType?: string;
    daysOfWeek?: string[];
    done: boolean;
    createdAt: string;
};

const TRAINING_TYPES = [
    { key: 'COSTAS', label: 'Costas', emoji: '🔙', color: '#8b5cf6' },
    { key: 'PEITO', label: 'Peito', emoji: '💪', color: '#ef4444' },
    { key: 'PERNAS', label: 'Pernas', emoji: '🦵', color: '#22c55e' },
    { key: 'OMBRO', label: 'Ombro', emoji: '🤸', color: '#f97316' },
    { key: 'BRACOS', label: 'Braços', emoji: '💪', color: '#06b6d4' },
    { key: 'CORE', label: 'Core', emoji: '🧘', color: '#eab308' },
    { key: 'CARDIO', label: 'Cardio', emoji: '🏃', color: '#ec4899' },
    { key: 'CORPO_TODO', label: 'Full Body', emoji: '🏋️', color: '#3b82f6' },
    { key: 'GERAL', label: 'Geral', emoji: '📋', color: '#64748b' },
];

const WEEK_DAYS = [
    { key: 'MONDAY', label: 'Seg', short: 'S' },
    { key: 'TUESDAY', label: 'Ter', short: 'T' },
    { key: 'WEDNESDAY', label: 'Qua', short: 'Q' },
    { key: 'THURSDAY', label: 'Qui', short: 'Q' },
    { key: 'FRIDAY', label: 'Sex', short: 'S' },
    { key: 'SATURDAY', label: 'Sáb', short: 'S' },
    { key: 'SUNDAY', label: 'Dom', short: 'D' },
];

function getTrainingMeta(trainingType?: string) {
    return TRAINING_TYPES.find(t => t.key === trainingType) || TRAINING_TYPES[TRAINING_TYPES.length - 1];
}

// @ts-ignore
export default function TasksScreen({ user, route }: { user: any, route?: any }) {
    const { theme } = useTheme();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const isClient = user?.role === 'CLIENT';
    const initialClientId = route?.params?.clientId;
    const [clients, setClients] = useState<Client[]>([]);
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingTasks, setLoadingTasks] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [showClientPicker, setShowClientPicker] = useState(false);

    // Filters
    const [trainingFilter, setTrainingFilter] = useState<string>('ALL');
    const [dayFilter, setDayFilter] = useState<string>('ALL');
    const [showTaskModal, setShowTaskModal] = useState(false);
    const [selectedTask, setSelectedTask] = useState<Task | null>(null);

    // Exercises Modal State
    const [showExercisesModal, setShowExercisesModal] = useState(false);
    const [exercisesTaskId, setExercisesTaskId] = useState<number | null>(null);
    const [exercisesTaskTitle, setExercisesTaskTitle] = useState('');

    useEffect(() => {
        if (isClient) {
            fetchMyTasks();
        } else {
            fetchClients();
        }
    }, [isClient]);

    useEffect(() => {
        if (!isClient && selectedClient) {
            fetchTasks(selectedClient.id);
        }
    }, [selectedClient, isClient]);

    useEffect(() => {
        if (initialClientId && clients.length > 0) {
            const client = clients.find(c => c.id === initialClientId);
            if (client && client.id !== selectedClient?.id) {
                setSelectedClient(client);
            }
        }
    }, [initialClientId, clients]);

    // ... fetch functions ...

    const handleToggleDone = async (task: Task) => {
        // Optimistic update
        const originalTasks = [...tasks];
        setTasks(tasks.map(t => t.id === task.id ? { ...t, done: !t.done } : t));

        try {
            await api.put(`/client-tasks/${task.id}`, { done: !task.done });
        } catch (error) {
            setTasks(originalTasks); // Revert on error
            Alert.alert('Erro', 'Falha ao atualizar status');
        }
    };

    const fetchMyTasks = async () => {
        setLoading(true);
        setLoadError(null);
        try {
            const res = await api.get('/my-tasks?includeExercises=true');
            setTasks(extractApiList<Task>(res.data));
        } catch {
            setLoadError('Não foi possível carregar as tarefas. Verifique a conexão e tente novamente.');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const fetchClients = async () => {
        setLoadError(null);
        try {
            const res = await api.get('/clients');
            const data = extractApiList<Client>(res.data);
            setClients(data);

            // Auto-select from param or first client
            if (initialClientId) {
                const preselected = data.find((c: any) => c.id === initialClientId);
                if (preselected) setSelectedClient(preselected);
                else if (data.length > 0 && !selectedClient) setSelectedClient(data[0]);
            } else if (data.length > 0 && !selectedClient) {
                setSelectedClient(data[0]);
            }
        } catch {
            setLoadError('Não foi possível carregar os alunos. Verifique a conexão e tente novamente.');
        } finally {
            setLoading(false);
        }
    };

    const fetchTasks = async (clientId: number) => {
        setLoadingTasks(true);
        setLoadError(null);
        try {
            const allTasks: Task[] = [];
            let cursor: string | null = null;
            let pageCount = 0;

            do {
                const params = new URLSearchParams({ clientId: String(clientId), limit: '100' });
                if (cursor) params.set('cursor', cursor);
                const res = await api.get(`/client-tasks?${params.toString()}`);
                const page = extractApiPage<Task>(res.data);
                allTasks.push(...page.items);
                cursor = page.items.length > 0 ? page.nextCursor : null;
                pageCount += 1;
            } while (cursor && pageCount < 100);

            if (cursor) {
                throw new Error('A lista excede o limite de páginas permitido para esta tela.');
            }
            setTasks(allTasks);
        } catch {
            setTasks([]);
            setLoadError('Não foi possível carregar os treinos deste aluno. Verifique a conexão e tente novamente.');
        } finally {
            setLoadingTasks(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        if (selectedClient) {
            fetchTasks(selectedClient.id);
        } else {
            setRefreshing(false);
        }
    };

    // Filtered tasks
    const filteredTasks = useMemo(() => {
        return tasks.filter(t => {
            // Training type filter
            if (trainingFilter !== 'ALL' && t.trainingType !== trainingFilter) return false;
            // Day filter
            if (dayFilter !== 'ALL') {
                const days = Array.isArray(t.daysOfWeek) ? t.daysOfWeek : [];
                if (!days.includes(dayFilter)) return false;
            }
            return true;
        });
    }, [tasks, trainingFilter, dayFilter]);

    // Stats
    const completedCount = useMemo(() => tasks.filter(t => t.done).length, [tasks]);

    if (loading) {
        return <LoadingScreenState message="Carregando treinos..." />;
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow={isClient ? 'Seus Treinos' : 'Planejamento Semanal'}
                title={isClient ? 'Meus treinos' : 'Tarefas'}
                rightAction={
                    !isClient ? (
                        <HeaderActionButton
                            icon="plus"
                            onPress={() => {
                                if (!selectedClient) {
                                    Alert.alert('Atenção', 'Selecione um cliente primeiro');
                                    return;
                                }
                                setShowTaskModal(true);
                            }}
                            accessibilityLabel="Criar tarefa"
                        />
                    ) : undefined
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
                    <View style={styles.errorNotice} accessibilityRole="alert">
                        <Feather name="alert-circle" size={18} color={theme.colors.danger} />
                        <Text style={styles.errorNoticeText}>{loadError}</Text>
                    </View>
                )}

                {!isClient && (
                    <>
                        {/* CLIENT SELECTOR */}
                        <TouchableOpacity
                            style={styles.clientSelector}
                            onPress={() => setShowClientPicker(true)}
                        >
                            <View style={styles.clientSelectorContent}>
                                <View style={styles.clientAvatar}>
                                    <Text style={styles.clientAvatarText}>
                                        {selectedClient?.name?.charAt(0)?.toUpperCase() || '?'}
                                    </Text>
                                </View>
                                <View>
                                    <Text style={styles.clientSelectorLabel}>Cliente selecionado</Text>
                                    <Text style={styles.clientSelectorName}>
                                        {selectedClient?.name || 'Selecione um cliente'}
                                    </Text>
                                </View>
                            </View>
                            <Feather name="chevron-down" size={20} color={theme.colors.muted} />
                        </TouchableOpacity>

                        {/* CLIENT PICKER MODAL */}
                        <ClientPickerModal
                            visible={showClientPicker}
                            clients={clients}
                            selectedClientId={selectedClient?.id}
                            onSelect={(client) => setSelectedClient(client)}
                            onClose={() => setShowClientPicker(false)}
                        />
                    </>
                )}

                {(isClient || selectedClient) && (
                    <>
                        {/* STATS BAR */}
                        <View style={styles.statsRow}>
                            <View style={styles.statCard}>
                                <Text style={styles.statValue}>{tasks.length}</Text>
                                <Text style={styles.statLabel}>tarefas</Text>
                            </View>
                            <View style={styles.statCard}>
                                <Text style={[styles.statValue, { color: theme.colors.success }]}>{completedCount}</Text>
                                <Text style={styles.statLabel}>concluídas</Text>
                            </View>
                        </View>

                        {/* FILTERS */}
                        <View style={styles.filtersSection}>
                            {/* Training Type */}
                            <Text style={styles.filterLabel}>Tipo de treino</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
                                <TouchableOpacity
                                    style={[styles.filterPill, trainingFilter === 'ALL' && styles.filterPillActive]}
                                    onPress={() => setTrainingFilter('ALL')}
                                >
                                    <Text style={[styles.filterPillText, trainingFilter === 'ALL' && styles.filterPillTextActive]}>
                                        Todos
                                    </Text>
                                </TouchableOpacity>
                                {TRAINING_TYPES.slice(0, 5).map(tt => (
                                    <TouchableOpacity
                                        key={tt.key}
                                        style={[
                                            styles.filterPill,
                                            trainingFilter === tt.key && { backgroundColor: tt.color + '20', borderColor: tt.color }
                                        ]}
                                        onPress={() => setTrainingFilter(tt.key)}
                                    >
                                        <Text style={[styles.filterPillText, trainingFilter === tt.key && { color: tt.color }]}>
                                            {tt.emoji} {tt.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            {/* Day Filter */}
                            <Text style={[styles.filterLabel, { marginTop: 12 }]}>Dia da semana</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll}>
                                <TouchableOpacity
                                    style={[styles.filterPill, dayFilter === 'ALL' && styles.filterPillActive]}
                                    onPress={() => setDayFilter('ALL')}
                                >
                                    <Text style={[styles.filterPillText, dayFilter === 'ALL' && styles.filterPillTextActive]}>
                                        Todos
                                    </Text>
                                </TouchableOpacity>
                                {WEEK_DAYS.map(day => (
                                    <TouchableOpacity
                                        key={day.key}
                                        style={[styles.filterPill, dayFilter === day.key && styles.filterPillActive]}
                                        onPress={() => setDayFilter(day.key)}
                                    >
                                        <Text style={[styles.filterPillText, dayFilter === day.key && styles.filterPillTextActive]}>
                                            {day.short}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>

                        {/* TASKS */}
                        {loadingTasks ? (
                            <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />
                        ) : filteredTasks.length === 0 ? (
                            <View style={styles.emptyState}>
                                <MaterialCommunityIcons name="dumbbell" size={48} color={theme.colors.muted} />
                                <Text style={styles.emptyTitle}>
                                    {tasks.length === 0 ? 'Nenhuma tarefa' : 'Nenhum resultado'}
                                </Text>
                                <Text style={styles.emptySubtitle}>
                                    {tasks.length === 0
                                        ? (isClient ? 'Seu treinador ainda não adicionou treinos.' : 'Crie a primeira tarefa para este cliente.')
                                        : 'Ajuste os filtros para ver mais tarefas.'
                                    }
                                </Text>
                            </View>
                        ) : (
                            <View style={styles.tasksList}>
                                {filteredTasks.map(task => {
                                    const meta = getTrainingMeta(task.trainingType);
                                    const days = Array.isArray(task.daysOfWeek) ? task.daysOfWeek : [];
                                    const daysLabel = days.length > 0
                                        ? days.map(d => WEEK_DAYS.find(wd => wd.key === d)?.label || d).join(' • ')
                                        : 'Sem dia definido';

                                    return (
                                        <TouchableOpacity key={task.id} style={styles.taskCard} activeOpacity={0.7} onPress={() => setSelectedTask(task)}>
                                            {/* Header */}
                                            <View style={styles.taskHeader}>
                                                <View style={{ flex: 1 }}>
                                                    <View style={styles.taskTitleRow}>
                                                        <Text style={styles.taskTitle} numberOfLines={1}>{task.title}</Text>
                                                        <View style={[styles.trainingBadge, { backgroundColor: meta.color + '20' }]}>
                                                            <Text style={[styles.trainingBadgeText, { color: meta.color }]}>
                                                                {meta.emoji} {meta.label}
                                                            </Text>
                                                        </View>
                                                    </View>
                                                    <View style={styles.daysRow}>
                                                        <Feather name="calendar" size={12} color={theme.colors.muted} />
                                                        <Text style={styles.daysText}>{daysLabel}</Text>
                                                    </View>
                                                </View>
                                                <View style={[
                                                    styles.statusBadge,
                                                    task.done ? styles.statusDone : styles.statusPending
                                                ]}>
                                                    {/* Allow Client to toggle status by tapping badge */}
                                                    {isClient ? (
                                                        <TouchableOpacity onPress={() => handleToggleDone(task)}>
                                                            <Text style={[
                                                                styles.statusText,
                                                                task.done ? styles.statusTextDone : styles.statusTextPending
                                                            ]}>
                                                                {task.done ? 'Concluída' : 'Marcar Feito'}
                                                            </Text>
                                                        </TouchableOpacity>
                                                    ) : (
                                                        <Text style={[
                                                            styles.statusText,
                                                            task.done ? styles.statusTextDone : styles.statusTextPending
                                                        ]}>
                                                            {task.done ? 'Concluída' : 'Pendente'}
                                                        </Text>
                                                    )}
                                                </View>
                                            </View>

                                            {/* Description */}
                                            {task.description && (
                                                <Text style={styles.taskDescription} numberOfLines={2}>
                                                    {task.description}
                                                </Text>
                                            )}

                                            {/* Actions */}
                                            <View style={styles.taskActions}>
                                                <TouchableOpacity
                                                    style={styles.actionButton}
                                                    onPress={() => {
                                                        setExercisesTaskId(task.id);
                                                        setExercisesTaskTitle(task.title);
                                                        setShowExercisesModal(true);
                                                    }}
                                                >
                                                    <MaterialCommunityIcons name="dumbbell" size={16} color={theme.colors.primary} />
                                                    <Text style={styles.actionButtonText}>Exercícios</Text>
                                                </TouchableOpacity>
                                                <TouchableOpacity style={styles.actionButton}>
                                                    <Feather name="message-circle" size={16} color={theme.colors.muted} />
                                                    <Text style={[styles.actionButtonText, { color: theme.colors.muted }]}>Feedback</Text>
                                                </TouchableOpacity>
                                                <View style={{ flex: 1 }} />
                                                {!isClient && (
                                                    <>
                                                        <TouchableOpacity style={styles.iconButton} onPress={() => setSelectedTask(task)} accessibilityRole="button" accessibilityLabel="Editar tarefa">
                                                            <Feather name="edit-3" size={16} color={theme.colors.muted} />
                                                        </TouchableOpacity>
                                                        <TouchableOpacity style={styles.iconButton} onPress={() => {
                                                            Alert.alert('Excluir tarefa?', '', [
                                                                { text: 'Cancelar', style: 'cancel' },
                                                                {
                                                                    text: 'Excluir',
                                                                    style: 'destructive',
                                                                    onPress: async () => {
                                                                        try {
                                                                            await api.delete(`/client-tasks/${task.id}`);
                                                                            if (selectedClient) fetchTasks(selectedClient.id);
                                                                        } catch (e) {
                                                                            Alert.alert('Erro', 'Falha ao excluir');
                                                                        }
                                                                    }
                                                                }
                                                            ]);
                                                        }} accessibilityRole="button" accessibilityLabel="Excluir">
                                                            <Feather name="trash-2" size={16} color={theme.colors.danger} />
                                                        </TouchableOpacity>
                                                    </>
                                                )}
                                            </View>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        )}
                    </>
                )}

                {!selectedClient && clients.length > 0 && !isClient && (
                    <View style={styles.emptyState}>
                        <Feather name="users" size={48} color={theme.colors.muted} />
                        <Text style={styles.emptyTitle}>Nenhum cliente selecionado</Text>
                        <Text style={styles.emptySubtitle}>
                            Toque acima para selecionar um cliente e ver suas tarefas.
                        </Text>
                    </View>
                )}
            </ScrollView>

            {/* Task Form Modal */}
            {!isClient && selectedClient && (
                <TaskFormModal
                    visible={showTaskModal}
                    clientId={selectedClient.id}
                    clientName={selectedClient.name}
                    onClose={() => setShowTaskModal(false)}
                    onSaved={() => {
                        fetchTasks(selectedClient.id);
                        setShowTaskModal(false);
                    }}
                />
            )}

            {/* Task Detail Modal */}
            {(selectedClient || isClient) && (
                <TaskDetailModal
                    visible={!!selectedTask}
                    task={selectedTask}
                    clientName={selectedClient?.name || 'Seu Treino'}
                readOnly={isClient}
                    onClose={() => setSelectedTask(null)}
                    onUpdated={() => {
                        if (isClient) fetchMyTasks();
                        else if (selectedClient) fetchTasks(selectedClient.id);
                        setSelectedTask(null);
                    }}
                />
            )}

            {/* Exercises Modal */}
            <TaskExercisesModal
                visible={showExercisesModal}
                taskId={exercisesTaskId}
                taskTitle={exercisesTaskTitle}
                readOnly={isClient}
                onClose={() => setShowExercisesModal(false)}
                onUpdated={() => {
                    if (isClient) fetchMyTasks();
                    else if (selectedClient) fetchTasks(selectedClient.id);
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
    clientSelector: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    clientSelectorContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    clientAvatar: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    clientAvatarText: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    clientSelectorLabel: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    clientSelectorName: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    statsRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: theme.spacing.m,
    },
    statCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingVertical: 10,
        paddingHorizontal: 16,
    },
    statValue: {
        fontSize: 20,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    statLabel: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    filtersSection: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    filterLabel: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 8,
    },
    filterScroll: {
        flexDirection: 'row',
    },
    filterPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 99,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginRight: 8,
    },
    filterPillActive: {
        backgroundColor: theme.colors.primary + '15',
        borderColor: theme.colors.primary,
    },
    filterPillText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
    filterPillTextActive: {
        color: theme.colors.primary,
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
    tasksList: {
        gap: 12,
    },
    taskCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
    },
    taskHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    taskTitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 4,
    },
    taskTitle: {
        fontSize: 15,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    trainingBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 99,
    },
    trainingBadgeText: {
        fontSize: 10,
        fontWeight: '600',
    },
    daysRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    daysText: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
        alignSelf: 'flex-start',
    },
    statusDone: {
        backgroundColor: theme.colors.success + '20',
    },
    statusPending: {
        backgroundColor: '#f59e0b20',
    },
    statusText: {
        fontSize: 10,
        fontWeight: '600',
    },
    statusTextDone: {
        color: theme.colors.success,
    },
    statusTextPending: {
        color: '#f59e0b',
    },
    taskDescription: {
        fontSize: 13,
        color: theme.colors.muted,
        marginBottom: 12,
    },
    taskActions: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        gap: 8,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: theme.colors.primary + '10',
    },
    actionButtonText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.primary,
    },
    iconButton: {
        width: 32,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

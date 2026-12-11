import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { ClientTask, DayKey } from '../lib/types';
import TodosModal from '../components/TodosModal';
import DailyBonusModal from '../components/DailyBonusModal';
import StatsCard from '../components/StatsCard';
import GamificationCard from '../components/GamificationCard';
import LevelUpModal from '../components/LevelUpModal';
import XPToast from '../components/XPToast';
import StreakFreezeBadge from '../components/StreakFreezeBadge';
import { useHapticFeedback } from '../hooks';
import { useResponsive } from '../hooks/useResponsive';

const DAY_KEYS: DayKey[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const DAY_LABELS = ["S", "T", "Q", "Q", "S", "S", "D"];

function getTodayKey(): DayKey {
    const day = new Date().getDay();
    const map: Record<number, DayKey> = {
        0: "SUNDAY", 1: "MONDAY", 2: "TUESDAY", 3: "WEDNESDAY", 4: "THURSDAY", 5: "FRIDAY", 6: "SATURDAY",
    };
    return map[day] ?? "MONDAY";
}

function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return "Bom dia";
    if (hour < 18) return "Boa tarde";
    return "Boa noite";
}

type Client = {
    id: number;
    name: string;
    email?: string;
    phone?: string;
    taskCount?: number;
    pendingTasks?: number;
};

export default function HomeScreen({ user, onLogout }: { user: any, onLogout: () => void }) {
    const { theme } = useTheme();
    const { width } = useWindowDimensions();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme, width);
    const navigation = useNavigation();
    const haptic = useHapticFeedback();
    const [tasks, setTasks] = useState<ClientTask[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [loading, setLoading] = useState(true);
    const [showTodos, setShowTodos] = useState(false);
    const [showBonus, setShowBonus] = useState(false);
    const [bonusStatus, setBonusStatus] = useState<any>(null);
    const [xpData, setXpData] = useState<any>(null);

    // Gamification state
    const [showLevelUp, setShowLevelUp] = useState(false);
    const [levelUpInfo, setLevelUpInfo] = useState({ level: 1, title: '', color: '#6b7280' });
    const [xpToast, setXpToast] = useState({ visible: false, amount: 0 });

    const todayKey = getTodayKey();
    const greeting = getGreeting();
    const isClient = user.role === 'CLIENT';

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);

            // Fetch Daily Bonus Check (Non-blocking)
            api.get('/me/daily-bonus').then(res => {
                const status = res.data?.data || res.data;
                setBonusStatus(status);
                if (status?.canClaim) {
                    setTimeout(() => setShowBonus(true), 1000); // Small delay for UX
                }
            }).catch(err => {
            });

            // Fetch XP/Level data for gamification card (Non-blocking)
            if (isClient) {
                api.get('/me/achievements').then(res => {
                    const data = res.data?.data || res.data;
                    if (data?.xp) {
                        setXpData(data.xp);
                    }
                }).catch(err => {
                });
            }

            if (isClient) {
                // CLIENT: fetch their own tasks
                const res = await api.get('/my-tasks');
                const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
                setTasks(data);
            } else {
                // PROVIDER/ADMIN: fetch their clients list
                const res = await api.get('/clients?withStats=true');
                const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
                setClients(data);
            }
        } catch (error: any) {
        } finally {
            setLoading(false);
        }
    };

    // CLIENT-specific calculations
    const streak = useMemo(() => {
        if (!isClient) return 0;
        let count = 0;
        const today = new Date();
        const dayIndex = today.getDay() || 7;
        for (let i = dayIndex - 1; i >= 0; i--) {
            const dayKey = DAY_KEYS[i === 0 ? 6 : i - 1];
            const tasksForDay = tasks.filter(t => t.daysOfWeek?.includes(dayKey));
            if (tasksForDay.length === 0) continue;
            const allDone = tasksForDay.every(t => t.dailyDone?.[dayKey] === true);
            if (allDone) count++;
            else break;
        }
        return count;
    }, [tasks, isClient]);

    const weekProgress = useMemo(() => {
        if (!isClient) return [];
        return DAY_KEYS.map((dayKey, index) => {
            const isToday = dayKey === todayKey;
            const tasksForDay = tasks.filter(t => t.daysOfWeek?.includes(dayKey));
            const completed = tasksForDay.length > 0 && tasksForDay.every(t => t.dailyDone?.[dayKey] === true);
            const hasTasks = tasksForDay.length > 0;
            return { day: DAY_LABELS[index], completed, isToday, hasTasks };
        });
    }, [tasks, todayKey, isClient]);

    const todaysTasks = useMemo(() => {
        if (!isClient) return [];
        return tasks.filter(t => t.daysOfWeek?.includes(todayKey));
    }, [tasks, todayKey, isClient]);

    const completedCount = useMemo(() => tasks.filter(t => t.done).length, [tasks]);

    // ===== PROVIDER DASHBOARD =====
    if (!isClient) {
        // Calculate stats
        const activeClients = clients.filter((c: any) => c.active).length;
        const pendingTasks = clients.reduce((sum: number, c: any) => {
            const total = c.taskStats?.total ?? 0;
            const done = c.taskStats?.done ?? 0;
            return sum + (total - done);
        }, 0);
        const completedTasksCount = clients.reduce((sum: number, c: any) => {
            return sum + (c.taskStats?.done ?? 0);
        }, 0);

        return (
            <SafeAreaView style={styles.container} edges={['top']}>
                <ScrollView contentContainerStyle={getScrollContentStyle(true)} showsVerticalScrollIndicator={false}>
                    {/* HEADER */}
                    <View style={styles.header}>
                        <View>
                            <View style={styles.badge}>
                                <Text style={styles.badgeText}>PAINEL DO TREINADOR</Text>
                            </View>
                            <Text style={styles.greeting}>{greeting}, {user.name?.split(' ')[0] || "Treinador"}! 💪</Text>
                            <Text style={styles.subtitle}>Gerencie seus alunos, acompanhe treinos.</Text>
                        </View>
                    </View>

                    {/* QUICK ACTIONS */}
                    <View style={styles.quickActionsContainer}>
                        <TouchableOpacity
                            style={[styles.quickAction, styles.quickActionPrimary]}
                            onPress={() => { haptic.light(); navigation.navigate('Tasks' as never); }}
                            accessibilityRole="button"
                        >
                            <Feather name="plus" size={18} color={theme.colors.primaryForeground} />
                            <Text style={styles.quickActionTextPrimary} numberOfLines={2}>Criar treino</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.quickAction, styles.quickActionGreen]}
                            onPress={() => { haptic.light(); navigation.navigate('Clients' as never); }}
                            accessibilityRole="button"
                        >
                            <Feather name="user-plus" size={18} color={theme.colors.success} />
                            <Text style={[styles.quickActionText, { color: theme.colors.success }]} numberOfLines={2}>Cadastrar aluno</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.quickAction, styles.quickActionAmber]}
                            onPress={() => { haptic.light(); (navigation as any).navigate('More', { screen: 'Assessments' }); }}
                            accessibilityRole="button"
                        >
                            <Feather name="clipboard" size={18} color="#f59e0b" />
                            <Text style={[styles.quickActionText, { color: '#f59e0b' }]} numberOfLines={2}>Nova avaliação</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.quickAction, styles.quickActionOutline]}
                            onPress={() => { haptic.light(); (navigation as any).navigate('More', { screen: 'Calendar' }); }}
                            accessibilityRole="button"
                        >
                            <Feather name="calendar" size={18} color={theme.colors.primary} />
                            <Text style={styles.quickActionText} numberOfLines={2}>Agenda</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.quickAction, styles.quickActionOutline, width < 520 && styles.quickActionFull]} onPress={() => setShowTodos(true)} accessibilityRole="button">
                            <Feather name="check-square" size={18} color={theme.colors.primary} />
                            <Text style={styles.quickActionText} numberOfLines={2}>Lembretes</Text>
                        </TouchableOpacity>
                    </View>

                    {/* STATS GRID */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
                        <StatsCard
                            icon="users" label="Ativos"
                            value={loading ? '...' : activeClients}
                            color={theme.colors.primary}
                        />
                        <StatsCard
                            icon="clock" label="Pendentes"
                            value={loading ? '...' : pendingTasks}
                            color="#f59e0b"
                        />
                        <StatsCard
                            icon="check-circle" label="Concluídos"
                            value={loading ? '...' : completedTasksCount}
                            color={theme.colors.success}
                        />
                        <StatsCard
                            icon="message-square" label="Feedback"
                            value="0"
                            color="#f43763"
                        />
                    </View>

                    {/* ACTIVITY SECTION */}
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <View style={styles.iconBox}>
                                    <Feather name="activity" size={16} color={theme.colors.primary} />
                                </View>
                                <Text style={styles.sectionTitle}>Atividade Recente</Text>
                            </View>
                            <TouchableOpacity>
                                <Text style={styles.viewAllText}>Ver tudo</Text>
                            </TouchableOpacity>
                        </View>

                        {loading ? (
                            <ActivityIndicator color={theme.colors.primary} />
                        ) : (
                            <View style={styles.activityEmpty}>
                                <Feather name="inbox" size={24} color={theme.colors.muted} />
                                <Text style={styles.emptyText}>Nenhuma atividade recente</Text>
                            </View>
                        )}
                    </View>

                    {/* CLIENTS LIST */}
                    <View style={[styles.section, { marginTop: 16 }]}>
                        <View style={styles.sectionHeader}>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <View style={styles.iconBox}>
                                    <Feather name="users" size={16} color={theme.colors.primary} />
                                </View>
                                <Text style={styles.sectionTitle}>Seus Clientes</Text>
                            </View>
                            <TouchableOpacity>
                                <Feather name="arrow-right" size={16} color={theme.colors.primary} />
                            </TouchableOpacity>
                        </View>

                        {loading ? (
                            <ActivityIndicator color={theme.colors.primary} />
                        ) : clients.length === 0 ? (
                            <Text style={styles.emptyText}>Nenhum cliente cadastrado ainda.</Text>
                        ) : (
                            <View style={{ gap: 8 }}>
                                {clients.slice(0, 5).map(client => (
                                    <TouchableOpacity key={client.id} style={[styles.clientCard, { marginBottom: 0 }]} activeOpacity={0.7}>
                                        <View style={styles.clientAvatar}>
                                            <Text style={styles.clientAvatarText}>
                                                {client.name?.charAt(0)?.toUpperCase() || '?'}
                                            </Text>
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.clientName}>{client.name}</Text>
                                            <Text style={styles.clientInfo}>
                                                {(client as any).taskStats?.total || 0} treinos atribuídos
                                            </Text>
                                        </View>
                                        <Feather name="chevron-right" size={20} color={theme.colors.muted} />
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>
                </ScrollView>

                {/* Todos Modal */}
                <TodosModal visible={showTodos} onClose={() => setShowTodos(false)} />

                <DailyBonusModal
                    visible={showBonus}
                    status={bonusStatus}
                    onClose={() => setShowBonus(false)}
                    onClaimed={() => { }}
                />
            </SafeAreaView>
        );
    }

    // ===== CLIENT DASHBOARD =====
    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={getScrollContentStyle(true)} showsVerticalScrollIndicator={false}>

                {/* HEADER */}
                <View style={styles.header}>
                    <View>
                        <View style={styles.badge}>
                            <Text style={styles.badgeText}>PORTAL DO ALUNO</Text>
                        </View>
                        <Text style={styles.greeting}>{greeting}, {user.name?.split(' ')[0] || "Atleta"}! 💪</Text>
                        <Text style={styles.subtitle}>Foco no resultado.</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity onPress={() => { haptic.light(); setShowTodos(true); }} style={styles.profileButton} accessibilityRole="button" accessibilityLabel="Abrir tarefas pessoais">
                            <Feather name="check-square" size={20} color={theme.colors.muted} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => { haptic.light(); onLogout(); }} style={styles.profileButton} accessibilityRole="button" accessibilityLabel="Sair">
                            <Feather name="user" size={20} color={theme.colors.muted} />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* WEEK ROW */}
                <View style={styles.heroCard}>
                    <View style={styles.heroContent}>
                        <View style={styles.streakContainer}>
                            <Ionicons name="flame" size={24} color={theme.colors.warning} />
                            <Text style={styles.streakNumber}>{streak}</Text>
                            <Text style={styles.streakLabel}>dias seguidos</Text>
                            {xpData?.freezesAvailable > 0 && (
                                <View style={{ marginTop: 8 }}>
                                    <StreakFreezeBadge count={xpData.freezesAvailable} size="sm" />
                                </View>
                            )}
                        </View>
                        <View style={styles.heroInfo}>
                            <Text style={styles.heroTitle}>Sua Semana</Text>
                            <Text style={styles.heroSubtitle}>{weekProgress.filter(d => d.completed).length} de 7 concluídos</Text>
                        </View>
                    </View>

                    <View style={styles.weekRow}>
                        {weekProgress.map((day, idx) => (
                            <View key={idx} style={[
                                styles.dayBox,
                                day.completed ? styles.dayCompleted :
                                    day.isToday ? styles.dayToday :
                                        day.hasTasks ? styles.dayPending : styles.dayEmpty
                            ]}>
                                <Text style={styles.dayText}>{day.day}</Text>
                                <View style={styles.dayIcon}>
                                    {day.completed ? <Feather name="check-circle" size={12} color={theme.colors.success} /> :
                                        day.isToday ? <Feather name="target" size={12} color={theme.colors.primary} /> :
                                            day.hasTasks ? <Feather name="clock" size={12} color={theme.colors.warning} /> :
                                                <View style={styles.dot} />}
                                </View>
                            </View>
                        ))}
                    </View>
                </View>

                {/* CLIENT QUICK ACTIONS */}
                <View style={styles.quickActionsContainer}>
                    <TouchableOpacity
                        style={[styles.quickAction, styles.quickActionOutline]}
                        onPress={() => { haptic.light(); (navigation as any).navigate('More', { screen: 'Calendar' }); }}
                        accessibilityRole="button"
                    >
                        <Feather name="calendar" size={18} color={theme.colors.primary} />
                        <Text style={styles.quickActionText}>Agenda</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.quickAction, styles.quickActionOutline]}
                        onPress={() => { haptic.light(); (navigation as any).navigate('More', { screen: 'Assessments' }); }}
                        accessibilityRole="button"
                    >
                        <Feather name="activity" size={18} color="#f59e0b" />
                        <Text style={styles.quickActionText}>Avaliações</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.quickAction, styles.quickActionOutline, width < 520 && styles.quickActionFull]}
                        onPress={() => { haptic.light(); (navigation as any).navigate('More', { screen: 'Heatmap' }); }}
                        accessibilityRole="button"
                    >
                        <MaterialCommunityIcons name="fire" size={18} color={theme.colors.danger} />
                        <Text style={styles.quickActionText}>Heatmap</Text>
                    </TouchableOpacity>
                </View>

                {/* GAMIFICATION CARD */}
                {xpData && <GamificationCard data={xpData} />}

                {/* STATS GRID */}
                <View style={styles.statsGrid}>
                    <View style={[styles.statCard, { borderColor: theme.colors.success + '40', backgroundColor: theme.colors.success + '10' }]}>
                        <MaterialCommunityIcons name="dumbbell" size={20} color={theme.colors.success} style={{ marginBottom: 8 }} />
                        <Text style={styles.statValue}>{tasks.length}</Text>
                        <Text style={styles.statLabel}>Treinos</Text>
                    </View>
                    <View style={[styles.statCard, { borderColor: theme.colors.primary + '40', backgroundColor: theme.colors.primary + '10' }]}>
                        <Feather name="trending-up" size={20} color={theme.colors.primary} style={{ marginBottom: 8 }} />
                        <Text style={styles.statValue}>{completedCount}</Text>
                        <Text style={styles.statLabel}>Concluídos</Text>
                    </View>
                    <View style={[styles.statCard, { borderColor: theme.colors.warning + '40', backgroundColor: theme.colors.warning + '10' }]}>
                        <Feather name="message-square" size={20} color={theme.colors.warning} style={{ marginBottom: 8 }} />
                        <Text style={styles.statValue}>0</Text>
                        <Text style={styles.statLabel}>Msgs</Text>
                    </View>
                </View>

                {/* TODAYS WORKOUT */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={styles.iconBox}>
                                <MaterialCommunityIcons name="dumbbell" size={16} color={theme.colors.primary} />
                            </View>
                            <Text style={styles.sectionTitle}>Treino de Hoje</Text>
                        </View>
                        <TouchableOpacity>
                            <Feather name="arrow-right" size={16} color={theme.colors.primary} />
                        </TouchableOpacity>
                    </View>

                    {loading ? (
                        <ActivityIndicator color={theme.colors.primary} />
                    ) : todaysTasks.length === 0 ? (
                        <Text style={styles.emptyText}>Nenhum treino para hoje. Descanse! 🧘</Text>
                    ) : (
                        todaysTasks.map(task => {
                            const exCount = task.exercisesCount || task.exercises?.length || 0;
                            const exercises = task.exercises?.slice(0, 3) || [];

                            return (
                                <View key={task.id} style={styles.taskCardExpanded}>
                                    {/* Header */}
                                    <View style={styles.taskCardHeader}>
                                        <View style={[styles.taskIcon, task.done ? styles.taskIconDone : styles.taskIconPending]}>
                                            {task.done ? <Feather name="check-circle" size={16} color={theme.colors.success} /> : <MaterialCommunityIcons name="dumbbell" size={16} color={theme.colors.primary} />}
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.taskTitle, task.done && styles.taskTitleDone]}>{task.title}</Text>
                                            <Text style={styles.taskSubtitle}>{exCount} exercícios</Text>
                                        </View>
                                        {task.trainingType && (
                                            <View style={styles.trainingBadge}>
                                                <Text style={styles.trainingBadgeText}>{task.trainingType}</Text>
                                            </View>
                                        )}
                                    </View>

                                    {/* Exercises Preview */}
                                    {exercises.length > 0 && (
                                        <View style={styles.exercisesPreview}>
                                            {exercises.map((ex, i) => (
                                                <View key={ex.id} style={styles.exercisePreviewItem}>
                                                    <Text style={styles.exerciseNumber}>{i + 1}</Text>
                                                    <Text style={styles.exerciseName} numberOfLines={1}>{ex.customName}</Text>
                                                    <Text style={styles.exerciseSets}>{ex.sets}x{ex.repsMin}-{ex.repsMax}</Text>
                                                </View>
                                            ))}
                                            {exCount > 3 && (
                                                <Text style={styles.moreExercises}>+{exCount - 3} mais...</Text>
                                            )}
                                        </View>
                                    )}

                                    {/* Start Button */}
                                    {!task.done && (
                                        <TouchableOpacity style={styles.startButton}>
                                            <Feather name="play" size={16} color={theme.colors.primaryForeground} />
                                            <Text style={styles.startButtonText}>Iniciar Treino</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            );
                        })
                    )}
                </View>

            </ScrollView>

            {/* Daily Bonus Modal */}
            <TodosModal visible={showTodos} onClose={() => setShowTodos(false)} />
            <DailyBonusModal
                visible={showBonus}
                status={bonusStatus}
                onClose={() => setShowBonus(false)}
                onClaimed={() => { }}
            />

            {/* Gamification */}
            <LevelUpModal
                visible={showLevelUp}
                onClose={() => setShowLevelUp(false)}
                newLevel={levelUpInfo.level}
                levelTitle={levelUpInfo.title}
                levelColor={levelUpInfo.color}
            />
            <XPToast
                xpAmount={xpToast.amount}
                visible={xpToast.visible}
                onHide={() => setXpToast({ visible: false, amount: 0 })}
            />
        </SafeAreaView>
    );
}

const getStyles = (theme: any, width: number) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    scrollContent: {
        padding: theme.spacing.l,
        paddingBottom: 100,
    },

    header: {
        marginBottom: theme.spacing.xl,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
    },
    badge: {
        backgroundColor: theme.colors.primary + '20',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 99,
        alignSelf: 'flex-start',
        marginBottom: 8,
    },
    badgeText: {
        color: theme.colors.primary,
        fontSize: 10,
        fontWeight: '700',
    },
    greeting: {
        ...theme.typography.h2,
        color: theme.colors.foreground,
    },
    subtitle: {
        ...theme.typography.label,
        marginTop: 4,
    },
    profileButton: {
        padding: 8,
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.full,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    heroCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        padding: theme.spacing.m,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: theme.spacing.l,
    },
    heroContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: theme.spacing.m,
    },
    streakContainer: {
        alignItems: 'center',
        backgroundColor: theme.colors.neutral900,
        padding: 12,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        minWidth: 80,
    },
    streakNumber: {
        fontSize: 20,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    streakLabel: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    heroInfo: {
        flex: 1,
        marginLeft: 16,
        justifyContent: 'center',
    },
    heroTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    heroSubtitle: {
        fontSize: 14,
        color: theme.colors.muted,
    },
    weekRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 4,
    },
    dayBox: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
    },
    dayText: {
        fontSize: 10,
        color: theme.colors.muted,
        marginBottom: 4,
    },
    dayIcon: {
        height: 16,
        justifyContent: 'center',
    },
    dot: {
        width: 4, height: 4, borderRadius: 2, backgroundColor: theme.colors.border
    },
    dayCompleted: { backgroundColor: theme.colors.success + '15', borderColor: theme.colors.success + '40' },
    dayToday: { backgroundColor: theme.colors.primary + '15', borderColor: theme.colors.primary },
    dayPending: { backgroundColor: theme.colors.warning + '10', borderColor: theme.colors.warning + '40' },
    dayEmpty: { backgroundColor: 'transparent', borderColor: theme.colors.border },

    statsGrid: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: theme.spacing.l,
    },
    statCard: {
        flex: 1,
        padding: 12,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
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
    section: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        padding: theme.spacing.m,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    iconBox: {
        width: 32, height: 32, borderRadius: 8,
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center', justifyContent: 'center'
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    emptyText: {
        textAlign: 'center',
        color: theme.colors.muted,
        paddingVertical: 16,
    },
    taskCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        backgroundColor: theme.colors.surfaceMuted + '50',
        borderRadius: theme.borderRadius.lg,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    taskIcon: {
        width: 32, height: 32, borderRadius: 8,
        alignItems: 'center', justifyContent: 'center',
        marginRight: 12,
    },
    taskIconDone: { backgroundColor: theme.colors.success + '15' },
    taskIconPending: { backgroundColor: theme.colors.primary + '15' },
    taskTitle: {
        color: theme.colors.foreground,
        fontSize: 14,
        fontWeight: '500',
    },
    taskTitleDone: {
        color: theme.colors.muted,
        textDecorationLine: 'line-through',
    },
    // Expanded task card styles
    taskCardExpanded: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    taskCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    taskSubtitle: {
        fontSize: 12,
        color: theme.colors.muted,
        marginTop: 2,
    },
    trainingBadge: {
        backgroundColor: theme.colors.primary + '20',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    trainingBadgeText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    exercisesPreview: {
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    exercisePreviewItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 6,
        gap: 10,
    },
    exerciseNumber: {
        width: 20,
        height: 20,
        borderRadius: 10,
        backgroundColor: theme.colors.primary + '20',
        color: theme.colors.primary,
        fontSize: 10,
        fontWeight: '700',
        textAlign: 'center',
        lineHeight: 20,
    },
    exerciseName: {
        flex: 1,
        fontSize: 13,
        color: theme.colors.foreground,
    },
    exerciseSets: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    moreExercises: {
        fontSize: 11,
        color: theme.colors.primary,
        marginTop: 4,
    },
    startButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primary,
        paddingVertical: 12,
        borderRadius: 12,
        marginTop: 12,
        gap: 8,
    },
    startButtonText: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.primaryForeground,
    },
    // Provider-specific styles
    clientCard: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
        backgroundColor: theme.colors.surfaceMuted + '50',
        borderRadius: theme.borderRadius.lg,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    clientAvatar: {
        width: 34,
        height: 34,
        borderRadius: 17,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 10,
    },
    clientAvatarText: {
        color: theme.colors.primary,
        fontSize: 16,
        fontWeight: '700',
    },
    clientName: {
        color: theme.colors.foreground,
        fontSize: 14,
        fontWeight: '600',
    },
    clientInfo: {
        color: theme.colors.muted,
        fontSize: 12,
    },
    // Quick Actions styles
    quickActionsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'stretch',
        gap: 8,
        marginBottom: theme.spacing.m,
    },
    quickAction: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        width: width < 390 ? '100%' : width < 520 ? '48%' : width < 800 ? '31%' : undefined,
        flexGrow: width < 800 ? 0 : 1,
        flexShrink: 1,
        minWidth: 0,
        minHeight: 44,
        paddingHorizontal: width < 600 ? 8 : 11,
        paddingVertical: 8,
        borderRadius: 12,
    },
    quickActionOutline: {
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    quickActionFull: {
        width: '100%',
    },
    quickActionPrimary: {
        backgroundColor: theme.colors.primary,
    },
    quickActionGreen: {
        backgroundColor: theme.colors.success + '15',
        borderWidth: 1,
        borderColor: theme.colors.success + '40',
    },
    quickActionAmber: {
        backgroundColor: '#f59e0b15',
        borderWidth: 1,
        borderColor: '#f59e0b40',
    },
    quickActionTextPrimary: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.primaryForeground,
        flexShrink: 1,
        textAlign: 'center',
    },
    quickActionText: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.foreground,
        flexShrink: 1,
        textAlign: 'center',
    },
    // Stats 4-column grid
    statsGridFour: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: theme.spacing.m,
    },
    statCardSmall: {
        width: '48%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        padding: 12,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
    },
    statValueSmall: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    statLabelSmall: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    viewAllText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.primary,
    },
    activityEmpty: {
        alignItems: 'center',
        paddingVertical: 16,
        gap: 6,
    },
});

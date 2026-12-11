import React, { useEffect, useMemo, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader, LoadingScreenState } from '../components/ui';
import SessionModal from '../components/SessionModal';
import GenerateSessionsModal from '../components/GenerateSessionsModal';

import { Session } from '../lib/types';

type Client = {
    id: number;
    name: string;
};

const STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string }> = {
    scheduled: { label: 'Agendado', color: '#3b82f6', bgColor: '#3b82f620' },
    completed: { label: 'Concluído', color: '#22c55e', bgColor: '#22c55e20' },
    skipped: { label: 'Pulado', color: '#f59e0b', bgColor: '#f59e0b20' },
    rescheduled: { label: 'Reagendado', color: '#8b5cf6', bgColor: '#8b5cf620' },
    cancelled: { label: 'Cancelado', color: '#ef4444', bgColor: '#ef444420' },
};

const WEEK_DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

function getWeekDates(baseDate: Date): Date[] {
    const day = baseDate.getDay();
    const diff = baseDate.getDate() - day;
    const weekStart = new Date(baseDate);
    weekStart.setDate(diff);

    const dates: Date[] = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(weekStart);
        d.setDate(weekStart.getDate() + i);
        dates.push(d);
    }
    return dates;
}

function formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
}

// Training Type Configuration (Dynamic)
const getTrainingTypeConfig = (isDark: boolean) => {
    const opacity = isDark ? '20' : '15';
    // Helper to get color with opacity
    const hexToRgba = (hex: string, alpha: number) => {
        // Simple approximation or reuse existing hex+opacity if format allows
        return hex + (Math.round(alpha * 255).toString(16).padStart(2, '0'));
    };

    // In light mode, we want lighter backgrounds (e.g. blue-50/100) and darker text (blue-700/900)
    // In dark mode, we want darker backgrounds (blue-900) and lighter text (blue-100)

    // For simplicity sake in this refactor, we will use the Brand Colors for the "color" (border/icon)
    // and rely on Opacity for the background, and the Brand Color (or darker/lighter variant) for text.

    // Current consts were:
    // COSTAS: { color: '#60a5fa', bg: '#1e3a5f', text: '#dbeafe' } -> This was Dark Mode optimized

    // We will switch to a pattern:
    // Bg: Color + low opacity
    // Text: Color (or Color Darkened in light mode)
    // Border: Color

    const types: Record<string, { color: string; label: string; emoji: string }> = {
        COSTAS: { color: '#3b82f6', label: 'Costas', emoji: '🔙' }, // Blue-500
        PEITO: { color: '#ef4444', label: 'Peito', emoji: '💪' }, // Red-500
        PERNAS: { color: '#22c55e', label: 'Pernas', emoji: '🦵' }, // Green-500
        OMBRO: { color: '#f97316', label: 'Ombro', emoji: '🤸' }, // Orange-500
        BRACOS: { color: '#06b6d4', label: 'Braços', emoji: '💪' }, // Cyan-500
        CORE: { color: '#eab308', label: 'Core', emoji: '🧘' }, // Yellow-500
        CARDIO: { color: '#ec4899', label: 'Cardio', emoji: '🏃' }, // Pink-500
        CORPO_TODO: { color: '#8b5cf6', label: 'Corpo todo', emoji: '🏋️' }, // Purple-500
        GERAL: { color: '#64748b', label: 'Geral', emoji: '📋' }, // Slate-500
    };

    const config: Record<string, { color: string; bg: string; text: string; emoji: string; label: string }> = {};

    Object.keys(types).forEach(key => {
        const t = types[key];
        config[key] = {
            color: t.color,
            bg: t.color + opacity, // Hex Transparency
            text: t.color, // Use the color itself for text (usually readable on light tint)
            emoji: t.emoji,
            label: t.label
        };
    });
    return config;
};

export default function CalendarScreen({ user }: { user?: any }) {
    const { theme, isDark } = useTheme();
    const navigation = useNavigation<any>();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const TRAINING_TYPE_CONFIG = useMemo(() => getTrainingTypeConfig(isDark), [isDark]);
    const [clients, setClients] = useState<Client[]>([]);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // View State
    const [view, setView] = useState<'month' | 'week' | 'day'>('month');
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDate, setSelectedDate] = useState<Date | null>(new Date());

    // Filters
    const [selectedClient, setSelectedClient] = useState<number | null>(null);

    // Modals
    const [selectedSession, setSelectedSession] = useState<Session | null>(null);
    const [showGenerate, setShowGenerate] = useState(false);

    const isClient = user?.role === 'CLIENT';

    // Helper to get type config
    const getTypeConfig = (type?: string) => {
        const normalized = (type || 'GERAL').toUpperCase();
        return TRAINING_TYPE_CONFIG[normalized] || TRAINING_TYPE_CONFIG.GERAL;
    };

    // Calculate Date Range for Fetching
    const dateRange = useMemo(() => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();

        if (view === 'month') {
            const start = new Date(year, month, 1);
            start.setDate(start.getDate() - start.getDay()); // Start of week (padding)
            const end = new Date(year, month + 1, 0);
            end.setDate(end.getDate() + (6 - end.getDay())); // End of week (padding)
            return { start, end };
        } else if (view === 'week') {
            const start = new Date(currentDate);
            start.setDate(start.getDate() - start.getDay());
            const end = new Date(start);
            end.setDate(end.getDate() + 6);
            return { start, end };
        } else {
            return { start: currentDate, end: currentDate };
        }
    }, [currentDate, view]);

    useEffect(() => {
        fetchData();
    }, [user?.role, dateRange]);

    const fetchData = async () => {
        try {
            setLoading(true); // Soft loading
            const params = new URLSearchParams({
                startDate: formatDate(dateRange.start),
                endDate: formatDate(dateRange.end),
            });

            const promises: Promise<any>[] = [
                api.get(`/training-sessions?${params.toString()}`).catch(() => ({ data: [] }))
            ];

            if (!isClient) {
                promises.push(api.get('/clients').catch(() => ({ data: [] })));
            }

            const results = await Promise.all(promises);
            const sessionsRes = results[0];
            const clientsRes = !isClient ? results[1] : { data: [] };

            const clientsData = Array.isArray(clientsRes.data) ? clientsRes.data : (clientsRes.data?.data || []);
            const rawSessions = Array.isArray(sessionsRes.data) ? sessionsRes.data : (sessionsRes.data?.data || []);

            // Deduplicate
            const uniqueSessionsMap = new Map();
            rawSessions.forEach((s: any) => uniqueSessionsMap.set(s.id, s));
            const uniqueSessions = Array.from(uniqueSessionsMap.values());

            setClients(clientsData);
            setSessions(uniqueSessions as Session[]);
        } catch (error) {
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    // --- Helpers ---
    const navigate = (direction: -1 | 1) => {
        const newDate = new Date(currentDate);
        if (view === 'month') {
            newDate.setMonth(newDate.getMonth() + direction);
        } else if (view === 'week') {
            newDate.setDate(newDate.getDate() + (direction * 7));
        } else {
            newDate.setDate(newDate.getDate() + direction);
        }
        setCurrentDate(newDate);
    };

    const headerLabel = useMemo(() => {
        const monthNames = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
        if (view === 'month') {
            return `${monthNames[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
        } else if (view === 'week') {
            const start = new Date(currentDate);
            start.setDate(start.getDate() - start.getDay());
            const end = new Date(start);
            end.setDate(end.getDate() + 6);
            return `${start.getDate()} - ${end.getDate()} de ${monthNames[currentDate.getMonth()].substring(0, 3)}`;
        } else {
            return `${currentDate.getDate()} de ${monthNames[currentDate.getMonth()]}`;
        }
    }, [currentDate, view]);

    // Filter Logic
    const filteredSessions = useMemo(() => {
        if (!selectedClient) return sessions;
        return sessions.filter(s => s.clientId === selectedClient || s.clientTask?.clientId === selectedClient);
    }, [sessions, selectedClient]);

    // Group by Date
    const sessionsByDate = useMemo(() => {
        const grouped: Record<string, Session[]> = {};

        // Flatten range for grid generation
        const start = new Date(dateRange.start);
        const end = new Date(dateRange.end);
        const iter = new Date(start);

        while (iter <= end) {
            grouped[formatDate(iter)] = [];
            iter.setDate(iter.getDate() + 1);
        }

        filteredSessions.forEach(session => {
            const rawDate = session.date || session.scheduledAt;
            if (!rawDate) return;
            const dateKey = String(rawDate).split('T')[0];
            if (grouped[dateKey]) {
                grouped[dateKey].push(session);
            }
        });
        return grouped;
    }, [filteredSessions, dateRange]);

    // Stats Logic
    const stats = useMemo(() => {
        let scheduled = 0, completed = 0, skipped = 0;
        filteredSessions.forEach(s => {
            const status = s.status.toLowerCase();
            if (status === 'completed') completed++;
            else if (status === 'skipped' || status === 'cancelled') skipped++;
            else scheduled++;
        });
        const total = scheduled + completed + skipped;
        const adherence = total > 0 ? Math.round((completed / total) * 100) : 0;
        return { scheduled, completed, skipped, adherence };
    }, [filteredSessions]);

    // Grid Dates Generation
    const gridDates = useMemo(() => {
        const dates: Date[] = [];
        const start = new Date(dateRange.start);
        const end = new Date(dateRange.end);
        const iter = new Date(start);
        while (iter <= end) {
            dates.push(new Date(iter));
            iter.setDate(iter.getDate() + 1);
        }
        return dates;
    }, [dateRange]);

    if (loading) {
        return <LoadingScreenState message="Carregando calendário..." />;
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Agendamentos"
                title="Calendário"
                onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                bordered
                rightAction={
                    <TouchableOpacity style={styles.generateButton} onPress={() => setShowGenerate(true)} accessibilityRole="button" accessibilityLabel="Gerar sessões">
                        <MaterialCommunityIcons name="auto-fix" size={18} color={theme.colors.primaryForeground} />
                        <Text style={styles.generateButtonText}>Gerar</Text>
                    </TouchableOpacity>
                }
            />

            <ScrollView contentContainerStyle={getScrollContentStyle(true)} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}>

                {/* Stats Row */}
                <View style={styles.statsRow}>
                    <View style={styles.statItem}>
                        <View style={[styles.statDot, { backgroundColor: '#3b82f6' }]} />
                        <Text style={styles.statText}>{stats.scheduled} agendados</Text>
                    </View>
                    <View style={styles.statItem}>
                        <View style={[styles.statDot, { backgroundColor: '#22c55e' }]} />
                        <Text style={styles.statText}>{stats.completed} concluídos</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Text style={styles.statLabel}>Aderência:</Text>
                        <Text style={[styles.statValue, { color: stats.adherence >= 80 ? '#22c55e' : stats.adherence >= 50 ? '#f59e0b' : '#ef4444' }]}>
                            {stats.adherence}%
                        </Text>
                    </View>
                </View>

                {/* Controls: Navigation & View Switcher */}
                <View style={styles.controlsRow}>
                    <View style={styles.navButtons}>
                        <TouchableOpacity style={styles.iconBtn} onPress={() => navigate(-1)} accessibilityRole="button" accessibilityLabel="Mês anterior">
                            <Feather name="chevron-left" size={20} color={theme.colors.foreground} />
                        </TouchableOpacity>
                        <Text style={styles.dateLabel}>{headerLabel}</Text>
                        <TouchableOpacity style={styles.iconBtn} onPress={() => navigate(1)} accessibilityRole="button" accessibilityLabel="Mês seguinte">
                            <Feather name="chevron-right" size={20} color={theme.colors.foreground} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.viewSwitcher}>
                        {(['month', 'week', 'day'] as const).map(v => (
                            <TouchableOpacity
                                key={v}
                                style={[styles.viewBtn, view === v && styles.viewBtnActive]}
                                onPress={() => setView(v)}
                            >
                                <Text style={[styles.viewBtnText, view === v && styles.viewBtnTextActive]}>
                                    {v === 'month' ? 'Mês' : v === 'week' ? 'Sem' : 'Dia'}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* Clients Filter */}
                {!isClient && clients.length > 0 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.clientFilter}>
                        <TouchableOpacity style={[styles.clientPill, !selectedClient && styles.clientPillActive]} onPress={() => setSelectedClient(null)}>
                            <Text style={[styles.clientPillText, !selectedClient && styles.clientPillTextActive]}>Todos</Text>
                        </TouchableOpacity>
                        {clients.map(c => (
                            <TouchableOpacity key={c.id} style={[styles.clientPill, selectedClient === c.id && styles.clientPillActive]} onPress={() => setSelectedClient(c.id)}>
                                <Text style={[styles.clientPillText, selectedClient === c.id && styles.clientPillTextActive]}>{c.name.split(' ')[0]}</Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                )}

                {/* Calendar Grid (Month/Week) or Day View */}
                {view !== 'day' ? (
                    <View style={styles.calendarGrid}>
                        {/* Weekday Headers */}
                        <View style={styles.gridRow}>
                            {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => (
                                <Text key={d} style={styles.gridHeader}>{d}</Text>
                            ))}
                        </View>
                        {/* Days */}
                        <View style={styles.gridBody}>
                            {gridDates.map((date, idx) => {
                                const dateKey = formatDate(date);
                                const daySessions = sessionsByDate[dateKey] || [];
                                const isSelected = selectedDate && formatDate(selectedDate) === dateKey;
                                const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                                const isTodayDate = formatDate(date) === formatDate(new Date());

                                return (
                                    <TouchableOpacity
                                        key={dateKey}
                                        style={[
                                            styles.dayCell,
                                            !isCurrentMonth && styles.dayCellMuted,
                                            isSelected && styles.dayCellSelected,
                                            isTodayDate && !isSelected && styles.dayCellToday
                                        ]}
                                        onPress={() => setSelectedDate(date)}
                                    >
                                        <Text style={[
                                            styles.dayNumber,
                                            !isCurrentMonth && styles.dayNumberMuted,
                                            isSelected && styles.dayNumberSelected
                                        ]}>
                                            {date.getDate()}
                                        </Text>
                                        <View style={styles.dotsContainer}>
                                            {daySessions.slice(0, 3).map(s => {
                                                const color = s.status.toLowerCase() === 'completed' ? '#22c55e' :
                                                    s.status.toLowerCase() === 'skipped' ? '#f59e0b' : '#3b82f6';
                                                return <View key={s.id} style={[styles.dot, { backgroundColor: color }]} />;
                                            })}
                                            {daySessions.length > 3 && <View style={[styles.dot, { backgroundColor: theme.colors.muted }]} />}
                                        </View>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>
                ) : null}

                {/* Selected Day / Day View Details */}
                <View style={styles.detailsSection}>
                    <Text style={styles.sectionTitle}>
                        {selectedDate ?
                            `${selectedDate.getDate()} de ${["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"][selectedDate.getMonth()]}`
                            : 'Selecione um dia'}
                    </Text>

                    {selectedDate && (sessionsByDate[formatDate(selectedDate)] || []).length === 0 ? (
                        <View style={styles.emptyState}>
                            <Text style={styles.emptyText}>Nenhuma sessão agendada</Text>
                        </View>
                    ) : (
                        (sessionsByDate[selectedDate ? formatDate(selectedDate) : ''] || []).map(session => {
                            // Use Training Type for Card Styling
                            const typeKey = session.clientTask?.trainingType || session.trainingType;
                            const typeConfig = getTypeConfig(typeKey);

                            // Status Config for badge text or secondary indicator
                            const statusConfig = STATUS_CONFIG[session.status.toLowerCase()] || STATUS_CONFIG.scheduled;

                            return (
                                <TouchableOpacity key={session.id} style={styles.sessionCard} onPress={() => setSelectedSession(session)}>
                                    <View style={[styles.sessionIndicator, { backgroundColor: typeConfig.color }]} />
                                    <View style={styles.sessionContent}>
                                        <View style={styles.sessionHeaderRow}>
                                            <Text style={styles.sessionTitle}>
                                                {typeConfig.emoji} {session.task?.title || session.clientTask?.title || 'Treino'}
                                            </Text>
                                        </View>
                                        <Text style={styles.sessionSubtitle}>{session.client?.name || session.clientTask?.client?.name || 'Cliente'}</Text>
                                    </View>

                                    <View style={styles.badgesContainer}>
                                        {/* Training Type Badge */}
                                        <View style={[styles.sessionBadge, { backgroundColor: typeConfig.bg, borderColor: typeConfig.color, borderWidth: 1 }]}>
                                            <Text style={[styles.sessionBadgeText, { color: typeConfig.text }]}>{typeConfig.label}</Text>
                                        </View>

                                        {/* Status Badge */}
                                        <View style={[styles.sessionBadge, { backgroundColor: statusConfig.bgColor }]}>
                                            <Text style={[styles.sessionBadgeText, { color: statusConfig.color }]}>{statusConfig.label}</Text>
                                        </View>
                                    </View>
                                </TouchableOpacity>
                            );
                        })
                    )}
                </View>

            </ScrollView>

            <SessionModal visible={!!selectedSession} session={selectedSession} onClose={() => setSelectedSession(null)} onUpdated={() => { fetchData(); setSelectedSession(null); }} />
            <GenerateSessionsModal visible={showGenerate} clients={clients} onClose={() => setShowGenerate(false)} onSuccess={() => { fetchData(); setShowGenerate(false); }} />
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
    generateButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 10,
    },
    generateButtonText: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.primaryForeground,
    },
    scrollContent: {
        padding: theme.spacing.m,
        paddingBottom: 100,
    },
    statsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 16,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    statItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    statDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    statText: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    statLabel: {
        fontSize: 12,
        color: theme.colors.muted,
        marginRight: 4,
    },
    statValue: {
        fontSize: 12,
        fontWeight: '700',
    },
    controlsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    navButtons: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    iconBtn: {
        padding: 6,
        backgroundColor: theme.colors.surface,
        borderRadius: 6,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    dateLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        minWidth: 100,
        textAlign: 'center',
    },
    viewSwitcher: {
        flexDirection: 'row',
        backgroundColor: theme.colors.surface,
        borderRadius: 8,
        padding: 2,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    viewBtn: {
        paddingVertical: 6,
        paddingHorizontal: 10,
        borderRadius: 6,
    },
    viewBtnActive: {
        backgroundColor: theme.colors.primary,
    },
    viewBtnText: {
        fontSize: 12,
        color: theme.colors.muted,
        fontWeight: '500',
    },
    viewBtnTextActive: {
        color: theme.colors.primaryForeground,
        fontWeight: '700',
    },
    clientFilter: {
        marginBottom: 16,
    },
    clientPill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 16,
        backgroundColor: theme.colors.surface,
        marginRight: 8,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    clientPillActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    clientPillText: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    clientPillTextActive: {
        color: theme.colors.primaryForeground,
        fontWeight: '600',
    },
    calendarGrid: {
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        overflow: 'hidden',
        marginBottom: 16,
    },
    gridRow: {
        flexDirection: 'row',
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    gridHeader: {
        flex: 1,
        textAlign: 'center',
        paddingVertical: 8,
        fontSize: 11,
        color: theme.colors.muted,
        fontWeight: '600',
    },
    gridBody: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
    dayCell: {
        width: '14.28%', // 100% / 7
        aspectRatio: 0.8,
        borderRightWidth: 0.5,
        borderBottomWidth: 0.5,
        borderColor: theme.colors.border,
        padding: 4,
        alignItems: 'center',
    },
    dayCellMuted: {
        backgroundColor: theme.colors.background,
        opacity: 0.5,
    },
    dayCellSelected: {
        backgroundColor: theme.colors.primary + '15',
        borderColor: theme.colors.primary,
        borderWidth: 1,
    },
    dayCellToday: {
        backgroundColor: theme.colors.surface,
    },
    dayNumber: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.foreground,
        marginBottom: 4,
    },
    dayNumberMuted: {
        color: theme.colors.muted,
    },
    dayNumberSelected: {
        color: theme.colors.primary,
        fontWeight: 'bold',
    },
    dotsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 2,
    },
    dot: {
        width: 4,
        height: 4,
        borderRadius: 2,
    },
    detailsSection: {
        marginTop: 8,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.foreground,
        marginBottom: 12,
    },
    emptyState: {
        padding: 24,
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderStyle: 'dashed',
    },
    emptyText: {
        color: theme.colors.muted,
    },
    sessionCard: {
        flexDirection: 'row',
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        padding: 12,
        marginBottom: 8,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
        gap: 12,
    },
    sessionIndicator: {
        width: 4,
        height: 32,
        borderRadius: 2,
    },
    sessionContent: {
        flex: 1,
    },
    sessionHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 2,
    },
    badgesContainer: {
        flexDirection: 'row',
        gap: 6,
    },
    sessionTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    sessionSubtitle: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    sessionBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    sessionBadgeText: {
        fontSize: 10,
        fontWeight: '700',
    },
});


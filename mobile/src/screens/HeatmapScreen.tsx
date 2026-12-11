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
import BodyHeatmapFigure from '../components/BodyHeatmapFigure';

type MuscleVolume = {
    completed: number;
    planned: number;
    percent: number;
};

type HeatmapData = {
    totals: {
        tasks: number;
        exercises: number;
        planned: number;
        completed: number;
    };
    volumes: Record<string, MuscleVolume>;
    maxCompleted: number;
};

const MUSCLE_GROUPS = [
    { key: 'PEITO', label: 'Peito', emoji: '💪', color: '#ef4444' },
    { key: 'COSTAS', label: 'Costas', emoji: '🔙', color: '#8b5cf6' },
    { key: 'OMBRO', label: 'Ombros', emoji: '🤷', color: '#f97316' },
    { key: 'BRACOS', label: 'Braços', emoji: '💪', color: '#06b6d4' },
    { key: 'PERNAS', label: 'Pernas', emoji: '🦵', color: '#22c55e' },
    { key: 'CORE', label: 'Core', emoji: '🧘', color: '#eab308' },
    { key: 'GLUTEOS', label: 'Glúteos', emoji: '🍑', color: '#ec4899' },
];

const RANGE_OPTIONS = [
    { value: 7, label: '7 dias' },
    { value: 30, label: '30 dias' },
    { value: 90, label: '90 dias' },
    { value: 365, label: '1 ano' },
];



// @ts-ignore
export default function HeatmapScreen({ user }: { user?: any }) {
    const { theme } = useTheme();
    const navigation = useNavigation<any>();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const [data, setData] = useState<HeatmapData | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [range, setRange] = useState(30);

    const isClient = user?.role === 'CLIENT';
    const isProvider = user?.role === 'PROVIDER' || user?.role === 'ADMIN';

    useEffect(() => {
        fetchData();
    }, [range, user?.role]);

    const fetchData = async () => {
        try {
            // Use different endpoints based on role
            // PROVIDER: /provider/heatmap (aggregated across all clients)
            // CLIENT: /my-heatmap (personal data only)
            const endpoint = isClient ? `/my-heatmap?range=${range}` : `/provider/heatmap?range=${range}`;
            const res = await api.get(endpoint);
            // Handle API wrapper: { ok: true, data: {...} }
            const heatmapData = res.data?.data || res.data;
            setData(heatmapData);
        } catch (error: any) {
            const isNetworkError = !error.response || error.message === 'Network Error';
            if (!isNetworkError) {
            }
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    // Calculate stats
    const stats = useMemo(() => {
        if (!data) return { completed: 0, planned: 0, percent: 0 };
        const { completed, planned } = data.totals;
        return {
            completed,
            planned,
            percent: planned > 0 ? Math.round((completed / planned) * 100) : 0,
        };
    }, [data]);

    // Sort muscles by volume
    const sortedMuscles = useMemo(() => {
        if (!data?.volumes) return MUSCLE_GROUPS;
        return [...MUSCLE_GROUPS].sort((a, b) => {
            const va = data.volumes[a.key]?.completed || 0;
            const vb = data.volumes[b.key]?.completed || 0;
            return vb - va;
        });
    }, [data]);

    if (loading) {
        return <LoadingScreenState message="Carregando mapa muscular..." />;
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Análise"
                title="Heatmap"
                onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                bordered
                rightAction={
                    <View style={styles.headerBadge}>
                        <MaterialCommunityIcons name="fire" size={16} color="#f43f5e" />
                        <Text style={styles.headerBadgeText}>Mapa muscular</Text>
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
                {/* RANGE SELECTOR */}
                <View style={styles.rangeContainer}>
                    {RANGE_OPTIONS.map(opt => (
                        <TouchableOpacity
                            key={opt.value}
                            style={[styles.rangePill, range === opt.value && styles.rangePillActive]}
                            onPress={() => setRange(opt.value)}
                        >
                            <Text style={[styles.rangePillText, range === opt.value && styles.rangePillTextActive]}>
                                {opt.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* OVERVIEW STATS */}
                <View style={styles.overviewCard}>
                    <View style={styles.overviewHeader}>
                        <Feather name="bar-chart-2" size={18} color={theme.colors.primary} />
                        <Text style={styles.overviewTitle}>Resumo</Text>
                    </View>

                    <View style={styles.overviewStats}>
                        <View style={styles.overviewStatItem}>
                            <Text style={styles.overviewStatValue}>{data?.totals.tasks || 0}</Text>
                            <Text style={styles.overviewStatLabel}>Treinos</Text>
                        </View>
                        <View style={styles.overviewStatItem}>
                            <Text style={styles.overviewStatValue}>{stats.completed}</Text>
                            <Text style={styles.overviewStatLabel}>Concluídos</Text>
                        </View>
                        <View style={styles.overviewStatItem}>
                            <Text style={[styles.overviewStatValue, { color: theme.colors.primary }]}>
                                {stats.percent}%
                            </Text>
                            <Text style={styles.overviewStatLabel}>Taxa</Text>
                        </View>
                    </View>

                    {/* Progress Bar */}
                    <View style={styles.progressContainer}>
                        <View style={styles.progressBar}>
                            <View style={[styles.progressFill, { width: `${stats.percent}%` }]} />
                        </View>
                        <Text style={styles.progressText}>
                            {stats.completed} de {stats.planned} exercícios
                        </Text>
                    </View>
                </View>

                {/* INTENSITY LEGEND - Matching Web */}
                <View style={styles.intensityLegend}>
                    <Text style={styles.intensityTitle}>Intensidade:</Text>
                    <View style={styles.intensityRow}>
                        <View style={styles.intensityItem}>
                            <View style={[styles.intensityDot, { backgroundColor: '#be123c' }]} />
                            <Text style={styles.intensityLabel}>Altíssima</Text>
                        </View>
                        <View style={styles.intensityItem}>
                            <View style={[styles.intensityDot, { backgroundColor: '#f43f5e' }]} />
                            <Text style={styles.intensityLabel}>Alta</Text>
                        </View>
                        <View style={styles.intensityItem}>
                            <View style={[styles.intensityDot, { backgroundColor: '#fecdd3' }]} />
                            <Text style={styles.intensityLabel}>Média</Text>
                        </View>
                        <View style={styles.intensityItem}>
                            <View style={[styles.intensityDot, { backgroundColor: theme.colors.surfaceMuted }]} />
                            <Text style={styles.intensityLabel}>Sem atividade</Text>
                        </View>
                    </View>
                </View>

                {/* BODY HEATMAP FIGURES - Front & Back */}
                <View style={styles.bodyFiguresRow}>
                    <BodyHeatmapFigure
                        volumes={data?.volumes || {}}
                        maxCompleted={data?.maxCompleted || 0}
                        view="front"
                    />
                    <BodyHeatmapFigure
                        volumes={data?.volumes || {}}
                        maxCompleted={data?.maxCompleted || 0}
                        view="back"
                    />
                </View>

                {/* MUSCLE BAR CHART - "Músculos mais trabalhados" */}
                <View style={styles.muscleBarCard}>
                    <View style={styles.muscleBarHeader}>
                        <Feather name="bar-chart-2" size={16} color={theme.colors.primary} />
                        <Text style={styles.muscleBarTitle}>Músculos mais trabalhados</Text>
                    </View>

                    {sortedMuscles.slice(0, 8).map(muscle => {
                        const volume = data?.volumes?.[muscle.key];
                        const completed = volume?.completed || 0;
                        const percent = data?.maxCompleted ? Math.round((completed / data.maxCompleted) * 100) : 0;

                        return (
                            <View key={muscle.key} style={styles.muscleBarItem}>
                                <View style={styles.muscleBarLabelRow}>
                                    <View style={styles.muscleBarLabelLeft}>
                                        <View style={[styles.muscleBarDot, { backgroundColor: theme.colors.primary }]} />
                                        <Text style={styles.muscleBarName}>{muscle.label}</Text>
                                    </View>
                                    <Text style={styles.muscleBarValue}>{completed.toFixed(1)} séries</Text>
                                </View>
                                <View style={styles.muscleBarTrack}>
                                    <View style={[styles.muscleBarFill, { width: `${percent}%` }]} />
                                </View>
                            </View>
                        );
                    })}
                </View>
            </ScrollView>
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
    headerBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#f43f5e15',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 99,
        borderWidth: 1,
        borderColor: '#f43f5e30',
    },
    headerBadgeText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#f43f5e',
    },
    scrollContent: {
        padding: theme.spacing.m,
        paddingBottom: 100,
    },
    rangeContainer: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: theme.spacing.m,
    },
    rangePill: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: theme.borderRadius.lg,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
    },
    rangePillActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    rangePillText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
    rangePillTextActive: {
        color: theme.colors.primaryForeground,
    },
    overviewCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    overviewHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
    },
    overviewTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    overviewStats: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginBottom: 16,
    },
    overviewStatItem: {
        alignItems: 'center',
    },
    overviewStatValue: {
        fontSize: 20,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    overviewStatLabel: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    progressContainer: {
        gap: 8,
    },
    progressBar: {
        height: 8,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 4,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        backgroundColor: theme.colors.primary,
        borderRadius: 4,
    },
    progressText: {
        fontSize: 11,
        color: theme.colors.muted,
        textAlign: 'center',
    },
    section: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    iconBox: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center',
        justifyContent: 'center',
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    muscleGrid: {
        gap: 8,
    },
    muscleItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    muscleBox: {
        width: 44,
        height: 44,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    muscleEmoji: {
        fontSize: 20,
    },
    muscleInfo: {
        flex: 1,
    },
    muscleName: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
    muscleCount: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    percentBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    percentText: {
        fontSize: 12,
        fontWeight: '600',
    },
    legendCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
    },
    legendTitle: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 12,
    },
    legendRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    legendItem: {
        alignItems: 'center',
        gap: 4,
    },
    legendBox: {
        width: 24,
        height: 12,
        borderRadius: 4,
    },
    legendLabel: {
        fontSize: 9,
        color: theme.colors.muted,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 32,
        gap: 12,
    },
    emptyText: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
        marginTop: 12,
    },
    emptySubText: {
        fontSize: 14,
        color: theme.colors.muted,
        lineHeight: 20,
    },
    // === NEW STYLES FOR WEB-LIKE HEATMAP ===
    intensityLegend: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 12,
        marginBottom: 16,
    },
    intensityTitle: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    intensityRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    intensityItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    intensityDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    intensityLabel: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    bodyFiguresRow: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 16,
    },
    muscleBarCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        marginBottom: 16,
    },
    muscleBarHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
    },
    muscleBarTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    muscleBarItem: {
        marginBottom: 12,
    },
    muscleBarLabelRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
    },
    muscleBarLabelLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    muscleBarDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    muscleBarName: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
    muscleBarValue: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    muscleBarTrack: {
        height: 8,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 4,
        overflow: 'hidden',
    },
    muscleBarFill: {
        height: '100%',
        borderRadius: 4,
        backgroundColor: theme.colors.primary,
    },
});

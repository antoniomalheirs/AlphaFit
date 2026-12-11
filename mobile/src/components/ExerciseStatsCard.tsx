import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type ExerciseTemplate = {
    id: number;
    name: string;
    primaryMuscle?: string;
    secondaryMuscles?: string[] | string;
    videoUrl?: string | null;
    tips?: string | null;
};

type Props = {
    exercises: ExerciseTemplate[];
};

const MUSCLE_LABELS: Record<string, string> = {
    CHEST: 'Peito',
    BACK: 'Costas',
    SHOULDERS: 'Ombros',
    BICEPS: 'Bíceps',
    TRICEPS: 'Tríceps',
    FOREARMS: 'Antebraços',
    CORE: 'Core',
    QUADS: 'Quadríceps',
    HAMSTRINGS: 'Posteriores',
    GLUTES: 'Glúteos',
    CALVES: 'Panturrilhas',
    FULL_BODY: 'Corpo Inteiro',
};

const MUSCLE_COLORS: Record<string, string> = {
    CHEST: '#ef4444',
    BACK: '#3b82f6',
    SHOULDERS: '#f59e0b',
    BICEPS: '#22c55e',
    TRICEPS: '#8b5cf6',
    FOREARMS: '#06b6d4',
    CORE: '#ec4899',
    QUADS: '#f97316',
    HAMSTRINGS: '#14b8a6',
    GLUTES: '#a855f7',
    CALVES: '#64748b',
    FULL_BODY: '#2563eb', // Default primary, will be overridden by theme
};

function normalizeSecondary(raw: string[] | string | null | undefined): string[] {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    return String(raw).split(',').map(p => p.trim().toUpperCase()).filter(Boolean);
}

export default function ExerciseStatsCard({ exercises }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const stats = useMemo(() => {
        const withVideo = exercises.filter(t => t.videoUrl).length;
        const withTips = exercises.filter(t => t.tips).length;

        return {
            total: exercises.length,
            withVideo,
            withTips,
        };
    }, [exercises]);

    const muscleData = useMemo(() => {
        const counts: Record<string, { primary: number; secondary: number }> = {};

        Object.keys(MUSCLE_LABELS).forEach(mg => {
            counts[mg] = { primary: 0, secondary: 0 };
        });

        exercises.forEach(tpl => {
            const pm = tpl.primaryMuscle?.toUpperCase();
            if (pm && counts[pm]) {
                counts[pm].primary++;
            }
            const secondary = normalizeSecondary(tpl.secondaryMuscles);
            secondary.forEach(mg => {
                const mgUpper = mg.toUpperCase();
                if (counts[mgUpper]) counts[mgUpper].secondary++;
            });
        });

        return Object.keys(MUSCLE_LABELS)
            .map(mg => ({
                muscle: mg,
                label: MUSCLE_LABELS[mg],
                color: MUSCLE_COLORS[mg] || theme.colors.primary,
                primary: counts[mg].primary,
                secondary: counts[mg].secondary,
                total: counts[mg].primary + counts[mg].secondary,
            }))
            .filter(d => d.total > 0)
            .sort((a, b) => b.total - a.total)
            .slice(0, 6); // Top 6
    }, [exercises]);

    const maxTotal = Math.max(...muscleData.map(d => d.total), 1);

    return (
        <View style={styles.container}>
            {/* Stats Row */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.statsRow}
            >
                <View style={styles.statCard}>
                    <View style={[styles.statIcon, { backgroundColor: theme.colors.primary + '20' }]}>
                        <MaterialCommunityIcons name="dumbbell" size={18} color={theme.colors.primary} />
                    </View>
                    <View>
                        <Text style={styles.statValue}>{stats.total}</Text>
                        <Text style={styles.statLabel}>Total</Text>
                    </View>
                </View>

                <View style={styles.statCard}>
                    <View style={[styles.statIcon, { backgroundColor: '#22c55e20' }]}>
                        <Feather name="video" size={16} color="#22c55e" />
                    </View>
                    <View>
                        <Text style={styles.statValue}>{stats.withVideo}</Text>
                        <Text style={styles.statLabel}>Com Vídeo</Text>
                    </View>
                </View>

                <View style={styles.statCard}>
                    <View style={[styles.statIcon, { backgroundColor: '#f59e0b20' }]}>
                        <Feather name="info" size={16} color="#f59e0b" />
                    </View>
                    <View>
                        <Text style={styles.statValue}>{stats.withTips}</Text>
                        <Text style={styles.statLabel}>Com Dicas</Text>
                    </View>
                </View>
            </ScrollView>

            {/* Muscle Distribution */}
            {muscleData.length > 0 && (
                <View style={styles.muscleSection}>
                    <View style={styles.muscleSectionHeader}>
                        <Feather name="bar-chart-2" size={16} color={theme.colors.primary} />
                        <Text style={styles.muscleSectionTitle}>Distribuição Muscular</Text>
                    </View>

                    {muscleData.map((data, index) => {
                        const percent = (data.total / maxTotal) * 100;

                        return (
                            <View key={data.muscle} style={styles.muscleRow}>
                                <View style={styles.muscleInfo}>
                                    <View style={[styles.muscleDot, { backgroundColor: data.color }]} />
                                    <Text style={styles.muscleLabel}>{data.label}</Text>
                                </View>
                                <View style={styles.muscleBarContainer}>
                                    <View
                                        style={[
                                            styles.muscleBar,
                                            { width: `${percent}%`, backgroundColor: data.color }
                                        ]}
                                    />
                                </View>
                                <Text style={styles.muscleCount}>{data.total}</Text>
                            </View>
                        );
                    })}
                </View>
            )}
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        marginBottom: 20,
    },
    statsRow: {
        flexDirection: 'row',
        gap: 10,
        paddingBottom: 16,
    },
    statCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 14,
        paddingVertical: 12,
    },
    statIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statValue: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    statLabel: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    muscleSection: {
        backgroundColor: theme.colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 14,
    },
    muscleSectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 14,
    },
    muscleSectionTitle: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    muscleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 10,
    },
    muscleInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        width: 90,
    },
    muscleDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    muscleLabel: {
        fontSize: 12,
        color: theme.colors.foreground,
    },
    muscleBarContainer: {
        flex: 1,
        height: 8,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 4,
        overflow: 'hidden',
    },
    muscleBar: {
        height: '100%',
        borderRadius: 4,
    },
    muscleCount: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
        width: 24,
        textAlign: 'right',
    },
});

// mobile/src/components/ExercisesStats.tsx
import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { MUSCLE_GROUPS, MUSCLE_LABELS, MUSCLE_COLORS, getMuscleMeta, type MuscleGroup } from '../lib/muscleTypes';

type ExerciseTemplate = {
    id: number;
    name: string;
    primaryMuscle?: string | null;
    secondaryMuscles?: string[] | null;
};

type Props = {
    templates: ExerciseTemplate[];
};

type StatCard = {
    icon: string;
    iconSet: 'feather' | 'mci';
    label: string;
    value: string | number;
    color: string;
};

/**
 * Exercise library statistics component
 * Shows overview stats and muscle distribution chart
 */
export default function ExercisesStats({ templates }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    // Calculate stats
    const stats = useMemo(() => {
        const muscleCount: Record<string, number> = {};

        templates.forEach(t => {
            const primary = t.primaryMuscle?.toUpperCase() || 'OUTRO';
            muscleCount[primary] = (muscleCount[primary] || 0) + 1;

            // Count secondary muscles
            if (Array.isArray(t.secondaryMuscles)) {
                t.secondaryMuscles.forEach((m: string) => {
                    const upper = m.toUpperCase();
                    muscleCount[upper] = (muscleCount[upper] || 0) + 0.5; // Partial weight for secondary
                });
            }
        });

        const muscleData = Object.entries(muscleCount)
            .map(([muscle, count]) => ({
                muscle: muscle as MuscleGroup,
                count: Math.round(count),
                ...getMuscleMeta(muscle as MuscleGroup),
            }))
            .sort((a, b) => b.count - a.count)
            .slice(0, 5);

        const uniqueMuscles = new Set(templates.map(t => t.primaryMuscle?.toUpperCase()).filter(Boolean));

        return {
            total: templates.length,
            uniqueMuscles: uniqueMuscles.size,
            muscleData,
            mostCommon: muscleData[0]?.label || '—',
        };
    }, [templates]);

    const statCards: StatCard[] = [
        { icon: 'dumbbell', iconSet: 'mci', label: 'Total', value: stats.total, color: theme.colors.primary },
        { icon: 'target', iconSet: 'mci', label: 'Músculos', value: stats.uniqueMuscles, color: '#22c55e' },
        { icon: 'trending-up', iconSet: 'feather', label: 'Mais usado', value: stats.mostCommon, color: '#f59e0b' },
    ];

    const maxCount = Math.max(...stats.muscleData.map(d => d.count), 1);

    return (
        <View style={styles.container}>
            {/* Stat Cards */}
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.cardsRow}
            >
                {statCards.map((stat, i) => (
                    <View key={i} style={styles.statCard}>
                        <View style={[styles.iconBox, { backgroundColor: stat.color + '15' }]}>
                            {stat.iconSet === 'mci' ? (
                                <MaterialCommunityIcons name={stat.icon as any} size={20} color={stat.color} />
                            ) : (
                                <Feather name={stat.icon as any} size={20} color={stat.color} />
                            )}
                        </View>
                        <Text style={styles.statValue}>{stat.value}</Text>
                        <Text style={styles.statLabel}>{stat.label}</Text>
                    </View>
                ))}
            </ScrollView>

            {/* Muscle Distribution */}
            {stats.muscleData.length > 0 && (
                <View style={styles.chartCard}>
                    <Text style={styles.chartTitle}>Distribuição por Músculo</Text>
                    <View style={styles.chartBars}>
                        {stats.muscleData.map((item, i) => (
                            <View key={i} style={styles.barRow}>
                                <View style={styles.barLabel}>
                                    <Text style={styles.barEmoji}>{item.emoji}</Text>
                                    <Text style={styles.barLabelText}>{item.label}</Text>
                                </View>
                                <View style={styles.barContainer}>
                                    <View
                                        style={[
                                            styles.bar,
                                            {
                                                width: `${(item.count / maxCount) * 100}%`,
                                                backgroundColor: item.color,
                                            }
                                        ]}
                                    />
                                </View>
                                <Text style={styles.barCount}>{item.count}</Text>
                            </View>
                        ))}
                    </View>
                </View>
            )}
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        gap: 16,
    },
    cardsRow: {
        gap: 12,
        paddingHorizontal: 4,
    },
    statCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
        alignItems: 'center',
        minWidth: 100,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
    },
    statValue: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    statLabel: {
        fontSize: 11,
        color: theme.colors.muted,
        marginTop: 2,
    },
    chartCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
    },
    chartTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 16,
    },
    chartBars: {
        gap: 10,
    },
    barRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    barLabel: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        width: 80,
    },
    barEmoji: {
        fontSize: 12,
    },
    barLabelText: {
        fontSize: 12,
        color: theme.colors.foreground,
        fontWeight: '500',
    },
    barContainer: {
        flex: 1,
        height: 14,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 7,
        overflow: 'hidden',
    },
    bar: {
        height: '100%',
        borderRadius: 7,
    },
    barCount: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
        width: 24,
        textAlign: 'right',
    },
});

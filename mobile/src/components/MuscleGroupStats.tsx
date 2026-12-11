// mobile/src/components/MuscleGroupStats.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';

type MuscleData = {
    muscle: string;
    count: number;
    percentage: number;
};

type Props = {
    data: MuscleData[];
    title?: string;
};

const MUSCLE_COLORS: Record<string, string> = {
    PEITO: '#ef4444',
    COSTAS: '#3b82f6',
    PERNAS: '#22c55e',
    OMBROS: '#f59e0b',
    BICEPS: '#8b5cf6',
    TRICEPS: '#ec4899',
    ABDOMEN: '#06b6d4',
    GLUTEOS: '#84cc16',
    CORE: '#14b8a6',
    GERAL: '#6b7280',
};

const MUSCLE_LABELS: Record<string, string> = {
    PEITO: 'Peito',
    COSTAS: 'Costas',
    PERNAS: 'Pernas',
    OMBROS: 'Ombros',
    BICEPS: 'Bíceps',
    TRICEPS: 'Tríceps',
    ABDOMEN: 'Abdômen',
    GLUTEOS: 'Glúteos',
    CORE: 'Core',
    GERAL: 'Geral',
};

/**
 * Muscle group statistics with horizontal bar chart
 * Shows workout distribution by muscle group
 */
export default function MuscleGroupStats({ data, title = 'Músculos Mais Trabalhados' }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    if (!data || data.length === 0) {
        return (
            <View style={styles.card}>
                <Text style={styles.title}>{title}</Text>
                <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>Sem dados de treino ainda</Text>
                </View>
            </View>
        );
    }

    // Sort by count descending
    const sortedData = [...data].sort((a, b) => b.count - a.count).slice(0, 6);
    const maxCount = Math.max(...sortedData.map(d => d.count), 1);

    return (
        <View style={styles.card}>
            <Text style={styles.title}>{title}</Text>

            <View style={styles.chartContainer}>
                {sortedData.map((item, index) => {
                    const color = MUSCLE_COLORS[item.muscle] || MUSCLE_COLORS.GERAL;
                    const label = MUSCLE_LABELS[item.muscle] || item.muscle;
                    const barWidth = (item.count / maxCount) * 100;

                    return (
                        <View key={item.muscle} style={styles.barRow}>
                            {/* Label */}
                            <View style={styles.labelContainer}>
                                <View style={[styles.colorDot, { backgroundColor: color }]} />
                                <Text style={styles.label}>{label}</Text>
                            </View>

                            {/* Bar */}
                            <View style={styles.barContainer}>
                                <View
                                    style={[
                                        styles.bar,
                                        {
                                            width: `${barWidth}%`,
                                            backgroundColor: color,
                                        },
                                    ]}
                                />
                            </View>

                            {/* Count */}
                            <Text style={styles.count}>{item.count}</Text>
                        </View>
                    );
                })}
            </View>

            {/* Legend */}
            <View style={styles.legend}>
                <Text style={styles.legendText}>
                    Total: {data.reduce((sum, d) => sum + d.count, 0)} exercícios
                </Text>
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
    },
    title: {
        fontSize: 15,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 16,
    },
    chartContainer: {
        gap: 12,
    },
    barRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    labelContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        width: 80,
    },
    colorDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    label: {
        fontSize: 12,
        color: theme.colors.foreground,
        fontWeight: '500',
    },
    barContainer: {
        flex: 1,
        height: 16,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 8,
        overflow: 'hidden',
    },
    bar: {
        height: '100%',
        borderRadius: 8,
    },
    count: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
        width: 28,
        textAlign: 'right',
    },
    legend: {
        marginTop: 16,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    legendText: {
        fontSize: 11,
        color: theme.colors.muted,
        textAlign: 'center',
    },
    emptyState: {
        paddingVertical: 24,
        alignItems: 'center',
    },
    emptyText: {
        fontSize: 13,
        color: theme.colors.muted,
    },
});

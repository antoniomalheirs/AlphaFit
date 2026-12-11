import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import Svg, { Rect, G, Circle } from 'react-native-svg';
import { useTheme } from '../contexts/ThemeContext';

// Muscle groups and their positions on the body silhouette
const FRONT_MUSCLES = [
    { id: 'chest', label: 'Peito', x: 35, y: 80, w: 30, h: 25, group: 'CHEST' },
    { id: 'shoulders_l', label: 'Ombro E', x: 20, y: 70, w: 15, h: 20, group: 'SHOULDERS' },
    { id: 'shoulders_r', label: 'Ombro D', x: 65, y: 70, w: 15, h: 20, group: 'SHOULDERS' },
    { id: 'biceps_l', label: 'Bíceps E', x: 10, y: 90, w: 12, h: 30, group: 'BICEPS' },
    { id: 'biceps_r', label: 'Bíceps D', x: 78, y: 90, w: 12, h: 30, group: 'BICEPS' },
    { id: 'forearms_l', label: 'Antebraço E', x: 5, y: 120, w: 10, h: 25, group: 'FOREARMS' },
    { id: 'forearms_r', label: 'Antebraço D', x: 85, y: 120, w: 10, h: 25, group: 'FOREARMS' },
    { id: 'core', label: 'Core', x: 35, y: 105, w: 30, h: 35, group: 'CORE' },
    { id: 'quads_l', label: 'Quad E', x: 30, y: 145, w: 18, h: 45, group: 'QUADS' },
    { id: 'quads_r', label: 'Quad D', x: 52, y: 145, w: 18, h: 45, group: 'QUADS' },
    { id: 'calves_l', label: 'Panturrilha E', x: 32, y: 195, w: 14, h: 30, group: 'CALVES' },
    { id: 'calves_r', label: 'Panturrilha D', x: 54, y: 195, w: 14, h: 30, group: 'CALVES' },
];

const BACK_MUSCLES = [
    { id: 'traps', label: 'Trapézio', x: 35, y: 60, w: 30, h: 20, group: 'BACK' },
    { id: 'back', label: 'Costas', x: 30, y: 80, w: 40, h: 35, group: 'BACK' },
    { id: 'triceps_l', label: 'Tríceps E', x: 10, y: 90, w: 12, h: 30, group: 'TRICEPS' },
    { id: 'triceps_r', label: 'Tríceps D', x: 78, y: 90, w: 12, h: 30, group: 'TRICEPS' },
    { id: 'glutes', label: 'Glúteos', x: 30, y: 115, w: 40, h: 30, group: 'GLUTES' },
    { id: 'hams_l', label: 'Posterior E', x: 30, y: 145, w: 18, h: 45, group: 'HAMSTRINGS' },
    { id: 'hams_r', label: 'Posterior D', x: 52, y: 145, w: 18, h: 45, group: 'HAMSTRINGS' },
    { id: 'calves_back_l', label: 'Panturrilha E', x: 32, y: 195, w: 14, h: 30, group: 'CALVES' },
    { id: 'calves_back_r', label: 'Panturrilha D', x: 54, y: 195, w: 14, h: 30, group: 'CALVES' },
];

type Props = {
    primaryMuscle?: string;
    secondaryMuscles?: string[];
};

const getHeatColor = (intensity: number, theme: any): string => {
    // 0 = no activity (gray), 1 = max (red)
    if (intensity <= 0) return theme.colors.surfaceMuted;
    if (intensity < 0.3) return '#fecdd3'; // rose-200
    if (intensity < 0.6) return '#f43f5e'; // rose-500
    return '#be123c'; // rose-700
};

export default function ExerciseMuscleHeatmap({ primaryMuscle, secondaryMuscles = [] }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    // Build volume map
    const getIntensity = (muscleGroup: string): number => {
        if (primaryMuscle?.toUpperCase() === muscleGroup.toUpperCase()) return 1;
        if (secondaryMuscles.some(m => m.toUpperCase() === muscleGroup.toUpperCase())) return 0.55;
        return 0;
    };

    const renderMuscles = (muscles: typeof FRONT_MUSCLES) => {
        return muscles.map(muscle => {
            const intensity = getIntensity(muscle.group);
            const fill = getHeatColor(intensity, theme);

            return (
                <Rect
                    key={muscle.id}
                    x={muscle.x}
                    y={muscle.y}
                    width={muscle.w}
                    height={muscle.h}
                    rx={4}
                    fill={fill}
                    stroke={theme.colors.border}
                    strokeWidth={1}
                    opacity={intensity > 0 ? 0.9 : 0.5}
                />
            );
        });
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Heatmap do Exercício</Text>

            <View style={styles.bodiesRow}>
                {/* Front View */}
                <View style={styles.bodyContainer}>
                    <Text style={styles.bodyLabel}>FRENTE</Text>
                    <Svg width={100} height={230} viewBox="0 0 100 230">
                        {/* Body outline */}
                        <G opacity={0.3}>
                            <Circle cx={50} cy={30} r={18} fill={theme.colors.muted} />
                            <Rect x={30} y={48} width={40} height={70} rx={8} fill={theme.colors.muted} />
                            <Rect x={26} y={145} width={20} height={80} rx={8} fill={theme.colors.muted} />
                            <Rect x={54} y={145} width={20} height={80} rx={8} fill={theme.colors.muted} />
                            <Rect x={10} y={70} width={14} height={60} rx={6} fill={theme.colors.muted} />
                            <Rect x={76} y={70} width={14} height={60} rx={6} fill={theme.colors.muted} />
                        </G>
                        {/* Muscle overlays */}
                        {renderMuscles(FRONT_MUSCLES)}
                    </Svg>
                </View>

                {/* Back View */}
                <View style={styles.bodyContainer}>
                    <Text style={styles.bodyLabel}>COSTAS</Text>
                    <Svg width={100} height={230} viewBox="0 0 100 230">
                        {/* Body outline */}
                        <G opacity={0.3}>
                            <Circle cx={50} cy={30} r={18} fill={theme.colors.muted} />
                            <Rect x={30} y={48} width={40} height={70} rx={8} fill={theme.colors.muted} />
                            <Rect x={26} y={145} width={20} height={80} rx={8} fill={theme.colors.muted} />
                            <Rect x={54} y={145} width={20} height={80} rx={8} fill={theme.colors.muted} />
                            <Rect x={10} y={70} width={14} height={60} rx={6} fill={theme.colors.muted} />
                            <Rect x={76} y={70} width={14} height={60} rx={6} fill={theme.colors.muted} />
                        </G>
                        {/* Muscle overlays */}
                        {renderMuscles(BACK_MUSCLES)}
                    </Svg>
                </View>
            </View>

            {/* Legend */}
            <View style={styles.legend}>
                <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#be123c' }]} />
                    <Text style={styles.legendText}>Altíssima</Text>
                </View>
                <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#f43f5e' }]} />
                    <Text style={styles.legendText}>Alta</Text>
                </View>
                <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#fecdd3' }]} />
                    <Text style={styles.legendText}>Média</Text>
                </View>
                <View style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: '#e5e7eb' }]} />
                    <Text style={styles.legendText}>Sem</Text>
                </View>
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 12,
    },
    title: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginBottom: 12,
    },
    bodiesRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
    },
    bodyContainer: {
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        padding: 8,
        borderWidth: 1,
        borderColor: theme.colors.border + '50',
    },
    bodyLabel: {
        fontSize: 9,
        fontWeight: '600',
        color: theme.colors.muted,
        letterSpacing: 0.5,
        marginBottom: 4,
    },
    legend: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 12,
        marginTop: 12,
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    legendDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    legendText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.muted,
    },
});

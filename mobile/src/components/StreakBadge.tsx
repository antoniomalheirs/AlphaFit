import React from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    streak: number;
    size?: 'sm' | 'md' | 'lg';
    showLabel?: boolean;
};

export default function StreakBadge({ streak, size = 'md', showLabel = true }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    if (streak <= 0) return null;

    const sizeStyles = {
        sm: { container: styles.containerSm, text: styles.textSm, icon: 14 },
        md: { container: styles.containerMd, text: styles.textMd, icon: 16 },
        lg: { container: styles.containerLg, text: styles.textLg, icon: 20 },
    };

    const getFlameColor = () => {
        if (streak >= 100) return '#facc15'; // yellow
        if (streak >= 30) return '#fb923c';  // orange-400
        if (streak >= 7) return '#f97316';   // orange-500
        return '#ea580c';                     // orange-600
    };

    const getBgColor = () => {
        if (streak >= 100) return '#facc1520';
        if (streak >= 30) return '#fb923c20';
        return '#f9731620';
    };

    const currentSize = sizeStyles[size] || sizeStyles.md;
    const flameColor = getFlameColor();

    return (
        <View style={[styles.container, currentSize.container, { backgroundColor: getBgColor() }]}>
            <MaterialCommunityIcons name="fire" size={currentSize.icon} color={flameColor} />
            <Text style={[styles.streakText, currentSize.text, { color: flameColor }]}>
                {streak}
            </Text>
            {showLabel && (
                <Text style={styles.label}>
                    {streak === 1 ? 'dia' : 'dias'}
                </Text>
            )}
        </View>
    );
}

// Compact version for headers
export function StreakBadgeCompact({ streak }: { streak: number }) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    if (streak <= 0) return null;

    return (
        <View style={styles.compactContainer}>
            <MaterialCommunityIcons name="fire" size={14} color="#f97316" />
            <Text style={styles.compactText}>{streak}</Text>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: '#f9731630',
    },
    containerSm: {
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    containerMd: {
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 5,
    },
    containerLg: {
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 6,
    },
    streakText: {
        fontWeight: '700',
    },
    textSm: {
        fontSize: 12,
    },
    textMd: {
        fontSize: 14,
    },
    textLg: {
        fontSize: 18,
    },
    label: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    compactContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    compactText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#f97316',
    },
});

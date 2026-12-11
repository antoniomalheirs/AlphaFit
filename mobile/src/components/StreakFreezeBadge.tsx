// mobile/src/components/StreakFreezeBadge.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    count: number;
    showLabel?: boolean;
    size?: 'sm' | 'md' | 'lg';
};

export default function StreakFreezeBadge({
    count,
    showLabel = false,
    size = 'md'
}: Props) {
    const { theme } = useTheme();

    if (count <= 0) return null;

    const sizes = {
        sm: { icon: 12, text: 10, padding: 4 },
        md: { icon: 16, text: 12, padding: 6 },
        lg: { icon: 20, text: 14, padding: 8 },
    };

    const s = sizes[size];

    return (
        <View style={[styles.container, { paddingHorizontal: s.padding + 4, paddingVertical: s.padding }]}>
            <MaterialCommunityIcons name="snowflake" size={s.icon} color="#22d3ee" />
            <Text style={[styles.count, { fontSize: s.text }]}>{count}</Text>
            {showLabel && (
                <Text style={[styles.label, { fontSize: s.text - 2 }]}>
                    {count === 1 ? 'freeze' : 'freezes'}
                </Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(34, 211, 238, 0.15)', // cyan-400/15
        borderRadius: 99,
        borderWidth: 1,
        borderColor: 'rgba(34, 211, 238, 0.3)', // cyan-400/30
    },
    count: {
        fontWeight: '700',
        color: '#22d3ee', // cyan-400
    },
    label: {
        color: 'rgba(34, 211, 238, 0.8)',
        fontWeight: '500',
    },
});

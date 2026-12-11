import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    icon: any;
    iconFamily?: 'Feather' | 'MaterialCommunityIcons';
    label: string;
    value: string | number;
    trend?: string;
    color: string;
};

export default function StatsCard({ icon, iconFamily = 'Feather', label, value, trend, color }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const IconLib = iconFamily === 'MaterialCommunityIcons' ? MaterialCommunityIcons : Feather;

    return (
        <View style={styles.card}>
            <View style={styles.header}>
                <View style={[styles.iconContainer, { backgroundColor: color + '20' }]}>
                    <IconLib name={icon} size={16} color={color} />
                </View>
                {trend && (
                    <View style={[styles.trendBadge, { backgroundColor: theme.colors.success + '20' }]}>
                        <Feather name="trending-up" size={12} color={theme.colors.success} />
                        <Text style={styles.trendText}>{trend}</Text>
                    </View>
                )}
            </View>
            <View style={styles.content}>
                <Text style={styles.value}>{value}</Text>
                <Text style={styles.label}>{label}</Text>
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    card: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        padding: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        flex: 1, // Allow grid layout
        minWidth: '45%', // For 2 column grid
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    iconContainer: {
        width: 32,
        height: 32,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    trendBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: 99,
        gap: 4,
    },
    trendText: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.success,
    },
    content: {
        gap: 2,
    },
    value: {
        fontSize: 20,
        fontWeight: '800',
        color: theme.colors.foreground,
    },
    label: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
    },
});

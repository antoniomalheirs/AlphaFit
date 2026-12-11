// mobile/src/components/BadgeProgress.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Badge = {
    id: string;
    name: string;
    icon: string;
    progress: number; // 0-100
    target: number;
    current: number;
    earned: boolean;
};

type Props = {
    badges: Badge[];
    title?: string;
};

/**
 * Badge progress component
 * Shows progress towards earning badges/achievements
 */
export default function BadgeProgress({ badges, title = 'Próximas Conquistas' }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    // Filter to show only unearned badges, sorted by progress
    const inProgress = badges
        .filter(b => !b.earned && b.progress > 0)
        .sort((a, b) => b.progress - a.progress)
        .slice(0, 4);

    if (inProgress.length === 0) {
        return null;
    }

    return (
        <View style={styles.card}>
            <Text style={styles.title}>{title}</Text>

            <View style={styles.list}>
                {inProgress.map(badge => (
                    <View key={badge.id} style={styles.item}>
                        <View style={styles.iconBox}>
                            <MaterialCommunityIcons
                                name={badge.icon as any || 'trophy-outline'}
                                size={24}
                                color={theme.colors.primary}
                            />
                        </View>

                        <View style={styles.info}>
                            <View style={styles.infoHeader}>
                                <Text style={styles.badgeName}>{badge.name}</Text>
                                <Text style={styles.progressText}>
                                    {badge.current}/{badge.target}
                                </Text>
                            </View>

                            <View style={styles.progressBar}>
                                <View
                                    style={[
                                        styles.progressFill,
                                        {
                                            width: `${Math.min(badge.progress, 100)}%`,
                                            backgroundColor: badge.progress >= 80
                                                ? '#22c55e'
                                                : badge.progress >= 50
                                                    ? '#f59e0b'
                                                    : theme.colors.primary,
                                        },
                                    ]}
                                />
                            </View>
                        </View>
                    </View>
                ))}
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
    list: {
        gap: 12,
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center',
        justifyContent: 'center',
    },
    info: {
        flex: 1,
    },
    infoHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
    },
    badgeName: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    progressText: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    progressBar: {
        height: 6,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 3,
    },
});

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useNavigation } from '@react-navigation/native';

type XPData = {
    xp: number;
    level: number;
    levelTitle: string;
    levelColor: string;
    progress: {
        currentLevelXP: number;
        nextLevelXP: number;
        progressPercent: number;
    };
    nextLevelTitle: string | null;
};

type Props = {
    data: XPData | null;
};

export default function GamificationCard({ data }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const navigation = useNavigation<any>();

    if (!data) return null;

    const { xp, level, levelTitle, levelColor, progress, nextLevelTitle } = data;
    const xpInLevel = xp - progress.currentLevelXP;
    const xpNeeded = progress.nextLevelXP - progress.currentLevelXP;
    const percent = Math.min(progress.progressPercent, 100);

    return (
        <TouchableOpacity
            style={styles.container}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('More', { screen: 'Achievements' })}
        >
            {/* Level Badge */}
            <View style={[styles.levelBadge, { backgroundColor: levelColor }]}>
                <MaterialCommunityIcons name="star" size={12} color="#fff" />
                <Text style={styles.levelNumber}>{level}</Text>
            </View>

            {/* Info Section */}
            <View style={styles.info}>
                <View style={styles.titleRow}>
                    <Text style={[styles.levelTitle, { color: levelColor }]}>{levelTitle}</Text>
                    <View style={styles.xpBadge}>
                        <Feather name="zap" size={12} color="#f59e0b" />
                        <Text style={styles.xpText}>{xp.toLocaleString()} XP</Text>
                    </View>
                </View>

                {/* Progress Bar */}
                <View style={styles.progressContainer}>
                    <View style={styles.progressBar}>
                        <View
                            style={[
                                styles.progressFill,
                                { width: `${percent}%`, backgroundColor: levelColor }
                            ]}
                        />
                    </View>
                    <Text style={styles.progressText}>
                        {xpInLevel} / {xpNeeded}
                    </Text>
                </View>

                {/* Next Level Hint */}
                {nextLevelTitle && (
                    <View style={styles.nextLevelRow}>
                        <Feather name="chevron-up" size={12} color={theme.colors.muted} />
                        <Text style={styles.nextLevelText}>
                            Próximo: {nextLevelTitle}
                        </Text>
                    </View>
                )}
            </View>

            {/* Arrow */}
            <Feather name="chevron-right" size={20} color={theme.colors.muted} />
        </TouchableOpacity>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        padding: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: 16,
    },
    levelBadge: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
        elevation: 3,
    },
    levelNumber: {
        fontSize: 16,
        fontWeight: '800',
        color: '#fff',
        marginTop: -2,
    },
    info: {
        flex: 1,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    levelTitle: {
        fontSize: 14,
        fontWeight: '700',
    },
    xpBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: '#f59e0b15',
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 8,
    },
    xpText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#f59e0b',
    },
    progressContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    progressBar: {
        flex: 1,
        height: 6,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 3,
    },
    progressText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.muted,
        minWidth: 50,
        textAlign: 'right',
    },
    nextLevelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 4,
    },
    nextLevelText: {
        fontSize: 10,
        color: theme.colors.muted,
    },
});

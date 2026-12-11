import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

// Badge info mapping (same as web)
const BADGE_INFO: Record<string, { name: string; description: string; icon: string }> = {
    FIRST_LOGIN: { name: 'Primeiro Acesso', description: 'Fez o primeiro login no sistema', icon: '🎯' },
    FIRST_TASK: { name: 'Primeiro Treino', description: 'Completou o primeiro treino', icon: '💪' },
    STREAK_7: { name: 'Semana Perfeita', description: 'Manteve uma sequência de 7 dias', icon: '🔥' },
    STREAK_30: { name: 'Mês de Ferro', description: 'Manteve uma sequência de 30 dias', icon: '🏆' },
    STREAK_100: { name: 'Centurião', description: 'Manteve uma sequência de 100 dias', icon: '👑' },
    TASKS_10: { name: '10 Treinos', description: 'Completou 10 treinos', icon: '⭐' },
    TASKS_50: { name: '50 Treinos', description: 'Completou 50 treinos', icon: '🌟' },
    TASKS_100: { name: '100 Treinos', description: 'Completou 100 treinos', icon: '💫' },
    TASKS_500: { name: '500 Treinos', description: 'Completou 500 treinos', icon: '🎖️' },
    XP_1000: { name: '1K XP', description: 'Acumulou 1.000 pontos de XP', icon: '✨' },
    XP_5000: { name: '5K XP', description: 'Acumulou 5.000 pontos de XP', icon: '💎' },
    XP_10000: { name: '10K XP', description: 'Acumulou 10.000 pontos de XP', icon: '🏅' },
    LEVEL_5: { name: 'Nível 5', description: 'Alcançou o nível 5', icon: '🎮' },
    LEVEL_10: { name: 'Nível 10', description: 'Alcançou o nível 10', icon: '🎯' },
    LEVEL_25: { name: 'Nível 25', description: 'Alcançou o nível 25', icon: '🏆' },
    BONUS_CLAIMED: { name: 'Bônus Diário', description: 'Coletou o bônus diário', icon: '🎁' },
    EARLY_BIRD: { name: 'Madrugador', description: 'Treinou antes das 7h', icon: '🌅' },
    NIGHT_OWL: { name: 'Coruja', description: 'Treinou depois das 22h', icon: '🦉' },
};

type Badge = {
    type: string;
    earned: boolean;
    earnedAt?: string | null;
};

type Props = {
    badges: Badge[];
    showLocked?: boolean;
    size?: 'sm' | 'md' | 'lg';
};

export default function BadgeDisplay({ badges, showLocked = true, size = 'md' }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [selectedBadge, setSelectedBadge] = useState<Badge | null>(null);

    const sizeStyles = {
        sm: { badge: styles.badgeSm, icon: 18 },
        md: { badge: styles.badgeMd, icon: 22 },
        lg: { badge: styles.badgeLg, icon: 28 },
    };

    const filteredBadges = showLocked ? badges : badges.filter(b => b.earned);
    const currentSize = sizeStyles[size];

    const getBadgeInfo = (type: string) => {
        return BADGE_INFO[type] || { name: type, description: '', icon: '🏅' };
    };

    return (
        <View style={styles.container}>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.badgesRow}
            >
                {filteredBadges.map((badge) => {
                    const info = getBadgeInfo(badge.type);
                    return (
                        <TouchableOpacity
                            key={badge.type}
                            style={[
                                styles.badge,
                                currentSize.badge,
                                badge.earned ? styles.badgeEarned : styles.badgeLocked,
                            ]}
                            onPress={() => badge.earned && setSelectedBadge(badge)}
                            activeOpacity={badge.earned ? 0.7 : 1}
                        >
                            {badge.earned ? (
                                <Text style={{ fontSize: currentSize.icon }}>{info.icon}</Text>
                            ) : (
                                <Feather name="lock" size={currentSize.icon - 6} color={theme.colors.muted} />
                            )}
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            {/* Badge Detail Modal */}
            <DismissableModal
                visible={!!selectedBadge}
                onClose={() => setSelectedBadge(null)}
                contentStyle={styles.modalContent}
            >
                <View style={styles.modalInner}>
                    {selectedBadge && (
                        <>
                            <Text style={styles.modalIcon}>
                                {getBadgeInfo(selectedBadge.type).icon}
                            </Text>
                            <Text style={styles.modalTitle}>
                                {getBadgeInfo(selectedBadge.type).name}
                            </Text>
                            <Text style={styles.modalDesc}>
                                {getBadgeInfo(selectedBadge.type).description}
                            </Text>
                            {selectedBadge.earnedAt && (
                                <Text style={styles.modalDate}>
                                    Conquistado em {new Date(selectedBadge.earnedAt).toLocaleDateString('pt-BR')}
                                </Text>
                            )}
                        </>
                    )}
                </View>
            </DismissableModal>
        </View >
    );
}

// Single badge icon for inline display
export function BadgeIcon({ type, size = 'sm' }: { type: string; size?: 'sm' | 'md' | 'lg' }) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const info = BADGE_INFO[type] || { icon: '🏅' };
    const sizes = { sm: 16, md: 20, lg: 26 };

    return (
        <View style={[styles.inlineBadge, { width: sizes[size] + 8, height: sizes[size] + 8 }]}>
            <Text style={{ fontSize: sizes[size] }}>{info.icon}</Text>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        marginBottom: 8,
    },
    badgesRow: {
        flexDirection: 'row',
        gap: 8,
        paddingVertical: 4,
    },
    badge: {
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        borderWidth: 1,
    },
    badgeSm: {
        width: 40,
        height: 40,
    },
    badgeMd: {
        width: 48,
        height: 48,
    },
    badgeLg: {
        width: 64,
        height: 64,
    },
    badgeEarned: {
        backgroundColor: theme.colors.primary + '15',
        borderColor: theme.colors.primary + '30',
    },
    badgeLocked: {
        backgroundColor: theme.colors.surfaceMuted,
        borderColor: theme.colors.border,
        opacity: 0.5,
    },
    modalContent: {
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        // Remove fixed width/centering that was used for center modal
    },
    modalInner: {
        padding: 24,
        alignItems: 'center',
        paddingBottom: 40,
    },
    modalIcon: {
        fontSize: 56,
        marginBottom: 16,
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
        marginBottom: 8,
        textAlign: 'center',
    },
    modalDesc: {
        fontSize: 14,
        color: theme.colors.muted,
        textAlign: 'center',
        marginBottom: 12,
    },
    modalDate: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    inlineBadge: {
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
        backgroundColor: theme.colors.primary + '15',
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
    },
});

import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Image, Dimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type BadgeConfig = {
    type: string;
    info: {
        name: string;
        description: string;
        icon: string;
    };
    earned: boolean;
    earnedAt: string | null;
};

type Props = {
    visible: boolean;
    badge: BadgeConfig | null;
    onClose: () => void;
};

export default function AchievementDetailModal({ visible, badge, onClose }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    if (!badge) return null;

    return (
        <DismissableModal
            visible={visible}
            onClose={onClose}
            contentStyle={styles.modal}
        >
            <View>
                <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                    <Feather name="x" size={24} color={theme.colors.muted} />
                </TouchableOpacity>

                <View style={[styles.iconContainer, !badge.earned && styles.iconLocked]}>
                    <Text style={styles.emoji}>{badge.info.icon}</Text>
                </View>

                <Text style={styles.title}>{badge.info.name}</Text>

                {badge.earned ? (
                    <View style={styles.earnedBadge}>
                        <Feather name="check-circle" size={14} color={theme.colors.success} />
                        <Text style={styles.earnedText}>
                            Conquistado em {new Date(badge.earnedAt!).toLocaleDateString('pt-BR')}
                        </Text>
                    </View>
                ) : (
                    <View style={styles.lockedBadge}>
                        <Feather name="lock" size={14} color={theme.colors.muted} />
                        <Text style={styles.lockedText}>Bloqueado</Text>
                    </View>
                )}

                <Text style={styles.description}>
                    {badge.info.description || "Continue treinando para desbloquear esta conquista!"}
                </Text>

                <TouchableOpacity style={styles.okBtn} onPress={onClose}>
                    <Text style={styles.okBtnText}>Legal!</Text>
                </TouchableOpacity>
            </View>
        </DismissableModal>
    );
}


const getStyles = (theme: any) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        padding: 24,
        alignItems: 'center',
        // Shadow
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.30,
        shadowRadius: 4.65,
        elevation: 8,
    },
    closeBtn: {
        position: 'absolute',
        top: 16,
        right: 16,
        padding: 4,
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
        borderWidth: 2,
        borderColor: theme.colors.primary,
    },
    iconLocked: {
        backgroundColor: theme.colors.surfaceMuted,
        borderColor: theme.colors.border,
        opacity: 0.5,
    },
    emoji: {
        fontSize: 40,
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.foreground,
        textAlign: 'center',
        marginBottom: 8,
    },
    earnedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: theme.colors.success + '15',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        marginBottom: 16,
    },
    earnedText: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.success,
    },
    lockedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: theme.colors.surfaceMuted,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        marginBottom: 16,
    },
    lockedText: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    description: {
        fontSize: 14,
        color: theme.colors.muted,
        textAlign: 'center',
        lineHeight: 20,
        marginBottom: 24,
    },
    okBtn: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 32,
        paddingVertical: 12,
        borderRadius: 12,
        width: '100%',
        alignItems: 'center',
    },
    okBtnText: {
        color: theme.colors.primaryForeground,
        fontWeight: '700',
        fontSize: 16,
    },
});

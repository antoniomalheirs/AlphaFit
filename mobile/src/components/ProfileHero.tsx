// mobile/src/components/ProfileHero.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    name: string;
    email: string;
    image?: string | null;
    role: string;
    emailVerified: boolean;
    onEditPhoto?: () => void;
};

const ROLE_LABELS: Record<string, string> = {
    PROVIDER: 'Treinador',
    CLIENT: 'Aluno',
    ADMIN: 'Admin',
};

/**
 * Profile hero banner with avatar, name, email, role badge, and verification status
 */
export default function ProfileHero({
    name,
    email,
    image,
    role,
    emailVerified,
    onEditPhoto,
}: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const roleLabel = ROLE_LABELS[role] ?? role;

    return (
        <View style={styles.container}>
            <View style={styles.content}>
                {/* Avatar */}
                <View style={styles.avatarWrapper}>
                    <View style={styles.avatar}>
                        {image ? (
                            <Image source={{ uri: image }} style={styles.avatarImage} />
                        ) : (
                            <View style={styles.avatarPlaceholder}>
                                <Feather name="user" size={32} color={theme.colors.primary + '80'} />
                            </View>
                        )}
                    </View>
                    {onEditPhoto && (
                        <TouchableOpacity style={styles.editBtn} onPress={onEditPhoto} accessibilityRole="button" accessibilityLabel="Alterar foto do perfil">
                            <Feather name="camera" size={14} color="#fff" />
                        </TouchableOpacity>
                    )}
                </View>

                {/* Info */}
                <View style={styles.info}>
                    <Text style={styles.name}>{name || 'Seu Perfil'}</Text>
                    <View style={styles.emailRow}>
                        <Text style={styles.email} numberOfLines={1}>{email}</Text>
                        {emailVerified && (
                            <Feather name="check-circle" size={14} color="#22c55e" />
                        )}
                    </View>

                    {/* Badges */}
                    <View style={styles.badges}>
                        <View style={styles.roleBadge}>
                            <Text style={styles.roleBadgeText}>{roleLabel}</Text>
                        </View>
                        {emailVerified ? (
                            <View style={styles.verifiedBadge}>
                                <Feather name="check-circle" size={10} color="#16a34a" />
                                <Text style={styles.verifiedBadgeText}>Verificado</Text>
                            </View>
                        ) : (
                            <View style={styles.pendingBadge}>
                                <Text style={styles.pendingBadgeText}>Pendente</Text>
                            </View>
                        )}
                    </View>
                </View>
            </View>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        backgroundColor: theme.colors.primary + '15',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
        padding: 20,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    avatarWrapper: {
        position: 'relative',
    },
    avatar: {
        width: 72,
        height: 72,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 3,
        borderColor: theme.colors.primary + '30',
        backgroundColor: theme.colors.surfaceMuted,
    },
    avatarImage: {
        width: '100%',
        height: '100%',
    },
    avatarPlaceholder: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.primary + '15',
    },
    editBtn: {
        position: 'absolute',
        bottom: -4,
        right: -4,
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
        elevation: 3,
    },
    info: {
        flex: 1,
        gap: 6,
    },
    name: {
        fontSize: 22,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    emailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    email: {
        fontSize: 13,
        color: theme.colors.muted,
        maxWidth: 180,
    },
    badges: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginTop: 4,
    },
    roleBadge: {
        backgroundColor: theme.colors.primary + '15',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    roleBadgeText: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    verifiedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: 'rgba(34, 197, 94, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    verifiedBadgeText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#16a34a',
    },
    pendingBadge: {
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    pendingBadgeText: {
        fontSize: 11,
        fontWeight: '600',
        color: '#d97706',
    },
});

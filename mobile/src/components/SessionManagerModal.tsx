import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    Modal, ActivityIndicator, Alert
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import DismissableModal from './DismissableModal';

type Session = {
    id: string;
    ipAddress: string | null;
    deviceName: string | null;
    lastActive: string;
    createdAt: string;
    isCurrent: boolean;
};

type Props = {
    visible: boolean;
    onClose: () => void;
};

function getDeviceIcon(deviceName: string | null) {
    if (!deviceName) return 'globe';
    const lower = deviceName.toLowerCase();
    if (lower.includes('mobile') || lower.includes('android') || lower.includes('iphone')) {
        return 'smartphone';
    }
    if (lower.includes('tablet') || lower.includes('ipad')) {
        return 'tablet';
    }
    return 'monitor';
}

function formatDate(dateString: string): string {
    try {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Agora mesmo';
        if (diffMins < 60) return `${diffMins} min atrás`;
        if (diffHours < 24) return `${diffHours}h atrás`;
        if (diffDays < 7) return `${diffDays} dias atrás`;

        return date.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short',
        });
    } catch {
        return '--';
    }
}

export default function SessionManagerModal({ visible, onClose }: Props) {
    const { theme } = useTheme();
    const { height } = useResponsive();
    const styles = getStyles(theme, height);
    const [sessions, setSessions] = useState<Session[]>([]);
    const [loading, setLoading] = useState(true);
    const [revokingId, setRevokingId] = useState<string | null>(null);
    const [revokingAll, setRevokingAll] = useState(false);

    useEffect(() => {
        if (visible) {
            fetchSessions();
        }
    }, [visible]);

    const fetchSessions = async () => {
        setLoading(true);
        try {
            const res = await api.get('/me/sessions');
            const data = res.data?.data || res.data;
            setSessions(data.sessions || data || []);
        } catch (error) {
        } finally {
            setLoading(false);
        }
    };

    const revokeSession = async (sessionId: string) => {
        setRevokingId(sessionId);
        try {
            await api.delete(`/me/sessions/${sessionId}`);
            setSessions(prev => prev.filter(s => s.id !== sessionId));
            Alert.alert('Sucesso', 'Sessão encerrada');
        } catch (error: any) {
            Alert.alert('Erro', error.response?.data?.error || 'Falha ao encerrar sessão');
        } finally {
            setRevokingId(null);
        }
    };

    const revokeAllSessions = async () => {
        Alert.alert(
            'Encerrar todas?',
            'Isso irá desconectar você de todos os outros dispositivos.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Encerrar',
                    style: 'destructive',
                    onPress: async () => {
                        setRevokingAll(true);
                        try {
                            const res = await api.delete('/me/sessions');
                            const data = res.data?.data || res.data;
                            Alert.alert('Sucesso', `${data.revokedCount || 0} sessão(ões) encerrada(s)`);
                            fetchSessions();
                        } catch (error: any) {
                            Alert.alert('Erro', error.response?.data?.error || 'Falha ao encerrar sessões');
                        } finally {
                            setRevokingAll(false);
                        }
                    }
                }
            ]
        );
    };

    const otherSessionsCount = sessions.filter(s => !s.isCurrent).length;

    return (
        <DismissableModal visible={visible} onClose={onClose} contentStyle={styles.modal}>
            <View>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerIcon}>
                        <Feather name="shield" size={20} color={theme.colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.title}>Sessões Ativas</Text>
                        <Text style={styles.subtitle}>Gerencie onde você está logado</Text>
                    </View>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Content */}
                <ScrollView style={styles.content}>
                    {loading ? (
                        <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 40 }} />
                    ) : sessions.length === 0 ? (
                        <View style={styles.emptyState}>
                            <Feather name="shield" size={48} color={theme.colors.muted} />
                            <Text style={styles.emptyText}>Nenhuma sessão ativa</Text>
                        </View>
                    ) : (
                        sessions.map(session => (
                            <View
                                key={session.id}
                                style={[
                                    styles.sessionCard,
                                    session.isCurrent && styles.sessionCardCurrent
                                ]}
                            >
                                <View style={[
                                    styles.deviceIcon,
                                    session.isCurrent && styles.deviceIconCurrent
                                ]}>
                                    <Feather
                                        name={getDeviceIcon(session.deviceName) as any}
                                        size={20}
                                        color={session.isCurrent ? theme.colors.primary : theme.colors.muted}
                                    />
                                </View>

                                <View style={{ flex: 1 }}>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                        <Text style={styles.deviceName}>
                                            {session.deviceName || 'Dispositivo desconhecido'}
                                        </Text>
                                        {session.isCurrent && (
                                            <View style={styles.currentBadge}>
                                                <Text style={styles.currentBadgeText}>Atual</Text>
                                            </View>
                                        )}
                                    </View>
                                    <Text style={styles.sessionInfo}>
                                        {session.ipAddress ? `${session.ipAddress} • ` : ''}
                                        Ativo {formatDate(session.lastActive)}
                                    </Text>
                                </View>

                                {!session.isCurrent && (
                                    <TouchableOpacity
                                        style={styles.revokeBtn}
                                        onPress={() => revokeSession(session.id)}
                                        disabled={revokingId === session.id}
                                     accessibilityRole="button" accessibilityLabel="Revogar sessão">
                                        {revokingId === session.id ? (
                                            <ActivityIndicator size="small" color={theme.colors.danger} />
                                        ) : (
                                            <Feather name="trash-2" size={16} color={theme.colors.danger} />
                                        )}
                                    </TouchableOpacity>
                                )}
                            </View>
                        ))
                    )}
                </ScrollView>

                {/* Revoke All Button */}
                {!loading && otherSessionsCount > 0 && (
                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={styles.revokeAllBtn}
                            onPress={revokeAllSessions}
                            disabled={revokingAll}
                        >
                            {revokingAll ? (
                                <ActivityIndicator size="small" color={theme.colors.danger} />
                            ) : (
                                <Feather name="trash-2" size={16} color={theme.colors.danger} />
                            )}
                            <Text style={styles.revokeAllText}>
                                Encerrar todas as outras sessões ({otherSessionsCount})
                            </Text>
                        </TouchableOpacity>
                        <Text style={styles.revokeAllHint}>
                            Isso irá desconectar você de todos os outros dispositivos
                        </Text>
                    </View>
                )}
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any, height: number) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        maxHeight: '85%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    headerIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    subtitle: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    content: {
        padding: 16,
        maxHeight: Math.min(400, Math.round(height * 0.55)),
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    emptyText: {
        fontSize: 14,
        color: theme.colors.muted,
        marginTop: 12,
    },
    sessionCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceMuted + '30',
        marginBottom: 10,
    },
    sessionCardCurrent: {
        borderColor: theme.colors.primary + '40',
        backgroundColor: theme.colors.primary + '10',
    },
    deviceIcon: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: theme.colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
    },
    deviceIconCurrent: {
        backgroundColor: theme.colors.primary + '25',
    },
    deviceName: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    currentBadge: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 10,
    },
    currentBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.primaryForeground,
    },
    sessionInfo: {
        fontSize: 11,
        color: theme.colors.muted,
        marginTop: 2,
    },
    revokeBtn: {
        width: 32,
        height: 32,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: theme.colors.danger + '40',
        backgroundColor: theme.colors.danger + '15',
        alignItems: 'center',
        justifyContent: 'center',
    },
    footer: {
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    revokeAllBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.danger + '40',
        backgroundColor: theme.colors.danger + '15',
    },
    revokeAllText: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.danger,
    },
    revokeAllHint: {
        fontSize: 10,
        color: theme.colors.muted,
        textAlign: 'center',
        marginTop: 8,
    },
});

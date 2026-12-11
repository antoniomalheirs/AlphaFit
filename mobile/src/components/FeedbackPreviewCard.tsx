// mobile/src/components/FeedbackPreviewCard.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';

type FeedbackStats = {
    totalThreads: number;
    awaitingResponse: number;
    lastThread?: {
        clientName?: string;
        taskTitle?: string;
    };
};

type Props = {
    onPress?: () => void;
};

/**
 * Feedback preview card for HomeScreen dashboard
 * Shows conversation count, awaiting response count, and last activity
 */
export default function FeedbackPreviewCard({ onPress }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const navigation = useNavigation<any>();

    const [stats, setStats] = useState<FeedbackStats | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchStats();
    }, []);

    const fetchStats = async () => {
        try {
            const res = await api.get('/feedback/stats');
            const data = res.data?.data || res.data;
            setStats(data);
        } catch (e) {
            // Set defaults
            setStats({ totalThreads: 0, awaitingResponse: 0 });
        } finally {
            setLoading(false);
        }
    };

    const handlePress = () => {
        if (onPress) {
            onPress();
        } else {
            navigation.navigate('Chat');
        }
    };

    if (loading) {
        return (
            <View style={styles.card}>
                <View style={styles.header}>
                    <View style={styles.iconBox}>
                        <Feather name="message-square" size={18} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.title}>Feedbacks</Text>
                </View>
                <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 12 }} />
            </View>
        );
    }

    return (
        <TouchableOpacity style={styles.card} onPress={handlePress} activeOpacity={0.7}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.iconBox}>
                    <Feather name="message-square" size={18} color={theme.colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Feedbacks</Text>
                    <Text style={styles.subtitle}>Conversas de ajuste</Text>
                </View>
                <Feather name="chevron-right" size={18} color={theme.colors.muted} />
            </View>

            {/* Stats Grid */}
            <View style={styles.statsRow}>
                <View style={styles.stat}>
                    <Text style={styles.statValue}>{stats?.totalThreads || 0}</Text>
                    <Text style={styles.statLabel}>Conversas</Text>
                </View>
                <View style={[styles.stat, styles.statMiddle]}>
                    <Text style={[styles.statValue, stats?.awaitingResponse ? styles.statWarning : null]}>
                        {stats?.awaitingResponse || 0}
                    </Text>
                    <Text style={styles.statLabel}>Aguardando</Text>
                </View>
                <View style={styles.stat}>
                    <Text style={styles.statValueSmall} numberOfLines={1}>
                        {stats?.lastThread?.taskTitle || '—'}
                    </Text>
                    <Text style={styles.statLabel}>Última</Text>
                </View>
            </View>

            {/* Alert Banner */}
            {stats?.awaitingResponse && stats.awaitingResponse > 0 && (
                <View style={styles.alertBanner}>
                    <Feather name="alert-circle" size={14} color="#f59e0b" />
                    <Text style={styles.alertText}>
                        {stats.awaitingResponse === 1
                            ? '1 conversa aguarda resposta'
                            : `${stats.awaitingResponse} conversas aguardam resposta`
                        }
                    </Text>
                </View>
            )}

            {/* Last Activity */}
            {stats?.lastThread?.clientName && (
                <View style={styles.footer}>
                    <Feather name="clock" size={12} color={theme.colors.muted} />
                    <Text style={styles.footerText}>
                        Último com <Text style={styles.footerBold}>{stats.lastThread.clientName}</Text>
                    </Text>
                </View>
            )}
        </TouchableOpacity>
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
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 15,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    subtitle: {
        fontSize: 12,
        color: theme.colors.muted,
        marginTop: 2,
    },
    statsRow: {
        flexDirection: 'row',
        marginTop: 16,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    stat: {
        flex: 1,
        alignItems: 'center',
    },
    statMiddle: {
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: theme.colors.border,
    },
    statValue: {
        fontSize: 22,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    statValueSmall: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    statWarning: {
        color: '#f59e0b',
    },
    statLabel: {
        fontSize: 10,
        fontWeight: '500',
        color: theme.colors.muted,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
        marginTop: 4,
    },
    alertBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        borderRadius: 10,
        padding: 10,
        marginTop: 12,
    },
    alertText: {
        fontSize: 12,
        fontWeight: '500',
        color: '#b45309',
        flex: 1,
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginTop: 12,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    footerText: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    footerBold: {
        fontWeight: '600',
        color: theme.colors.foreground,
    },
});

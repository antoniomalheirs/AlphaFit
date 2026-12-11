import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Linking } from 'react-native';
import { Feather } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type HistoryItem = {
    id: string;
    date: string;
    amount: number;
    status: 'paid' | 'failed' | 'pending' | 'refunded' | 'cancelled';
    description: string;
    currency?: string;
    invoiceUrl?: string;
};

type Props = {
    visible: boolean;
    onClose: () => void;
};

export default function SubscriptionHistory({ visible, onClose }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [loading, setLoading] = useState(true);
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [loadFailed, setLoadFailed] = useState(false);

    useEffect(() => {
        if (visible) {
            fetchHistory();
        }
    }, [visible]);

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const res = await api.get('/stripe/invoices');
            const data = res.data?.data || res.data;
            setHistory(Array.isArray(data) ? data : []);
            setLoadFailed(false);
        } catch {
            setHistory([]);
            setLoadFailed(true);
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number, currency = 'BRL') => {
        try {
            return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amount / 100);
        } catch {
            return `${(amount / 100).toFixed(2).replace('.', ',')} ${currency}`;
        }
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        });
    };

    const getStatusInfo = (status: string) => {
        switch (status) {
            case 'paid':
                return { label: 'Pago', color: '#22c55e', icon: 'check-circle' };
            case 'failed':
                return { label: 'Falhou', color: '#ef4444', icon: 'x-circle' };
            case 'pending':
                return { label: 'Pendente', color: '#f59e0b', icon: 'clock' };
            case 'refunded':
                return { label: 'Reembolsado', color: '#8b5cf6', icon: 'rotate-ccw' };
            case 'cancelled':
                return { label: 'Cancelado', color: theme.colors.muted, icon: 'slash' };
            default:
                return { label: status, color: theme.colors.muted, icon: 'circle' };
        }
    };

    const openInvoice = async (url?: string) => {
        if (!url || !url.startsWith('https://')) return;
        try {
            await Linking.openURL(url);
        } catch {
            Alert.alert('Fatura indisponível', 'Não foi possível abrir a fatura neste momento.');
        }
    };

    return (
        <DismissableModal visible={visible} onClose={onClose} contentStyle={styles.modal}>
            <View style={{ flex: 1 }}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerIcon}>
                        <Feather name="file-text" size={20} color={theme.colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.title}>Histórico de Pagamentos</Text>
                        <Text style={styles.subtitle}>Suas faturas recentes</Text>
                    </View>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Content */}
                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    {loading ? (
                        <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 40 }} />
                    ) : loadFailed ? (
                        <View style={styles.emptyState}>
                            <Feather name="alert-circle" size={40} color={theme.colors.muted} />
                            <Text style={styles.emptyText}>Não foi possível carregar as faturas</Text>
                            <TouchableOpacity onPress={() => void fetchHistory()} style={styles.retryButton}>
                                <Text style={styles.invoiceLink}>Tentar novamente</Text>
                            </TouchableOpacity>
                        </View>
                    ) : history.length === 0 ? (
                        <View style={styles.emptyState}>
                            <Feather name="inbox" size={40} color={theme.colors.muted} />
                            <Text style={styles.emptyText}>Nenhuma fatura encontrada</Text>
                        </View>
                    ) : (
                        history.map((item) => {
                            const statusInfo = getStatusInfo(item.status);
                            return (
                                <View key={item.id} style={styles.historyItem}>
                                    <View style={styles.historyLeft}>
                                        <View style={[styles.statusIcon, { backgroundColor: statusInfo.color + '20' }]}>
                                            <Feather name={statusInfo.icon as any} size={16} color={statusInfo.color} />
                                        </View>
                                        <View>
                                            <Text style={styles.historyDesc}>{item.description}</Text>
                                            <Text style={styles.historyDate}>{formatDate(item.date)}</Text>
                                        </View>
                                    </View>
                                    <View style={styles.historyRight}>
                                        <Text style={styles.historyAmount}>{formatCurrency(item.amount, item.currency)}</Text>
                                        <Text style={[styles.historyStatus, { color: statusInfo.color }]}>
                                            {statusInfo.label}
                                        </Text>
                                        {item.invoiceUrl ? (
                                            <TouchableOpacity onPress={() => void openInvoice(item.invoiceUrl)}>
                                                <Text style={styles.invoiceLink}>Abrir fatura</Text>
                                            </TouchableOpacity>
                                        ) : null}
                                    </View>
                                </View>
                            );
                        })
                    )}

                    {/* Summary */}
                    {!loading && history.length > 0 && (
                        <View style={styles.summaryCard}>
                            <Text style={styles.summaryTitle}>Resumo</Text>
                            <View style={styles.summaryRow}>
                                <Text style={styles.summaryLabel}>Total pago</Text>
                                <Text style={styles.summaryValue}>
                                    {formatCurrency(
                                        history.filter(h => h.status === 'paid').reduce((a, b) => a + b.amount, 0),
                                        history.find(h => h.currency)?.currency,
                                    )}
                                </Text>
                            </View>
                            <View style={styles.summaryRow}>
                                <Text style={styles.summaryLabel}>Faturas pagas</Text>
                                <Text style={styles.summaryValue}>
                                    {history.filter(h => h.status === 'paid').length}
                                </Text>
                            </View>
                        </View>
                    )}
                </ScrollView>
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        minHeight: '52%',
        maxHeight: '90%',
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
        flex: 1,
        padding: 16,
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
    invoiceLink: {
        fontSize: 11,
        color: theme.colors.primary,
        fontWeight: '600',
        marginTop: 4,
    },
    retryButton: {
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    historyItem: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        padding: 14,
        marginBottom: 10,
    },
    historyLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    statusIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    historyDesc: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    historyDate: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    historyRight: {
        alignItems: 'flex-end',
    },
    historyAmount: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    historyStatus: {
        fontSize: 11,
        fontWeight: '600',
    },
    summaryCard: {
        marginTop: 16,
        backgroundColor: theme.colors.primary + '10',
        borderRadius: 14,
        padding: 16,
    },
    summaryTitle: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 12,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 8,
    },
    summaryLabel: {
        fontSize: 13,
        color: theme.colors.muted,
    },
    summaryValue: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
});

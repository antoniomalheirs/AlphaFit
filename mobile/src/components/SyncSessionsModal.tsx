import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

const WEEKDAYS_PT: Record<number, string> = {
    0: 'Domingo',
    1: 'Segunda',
    2: 'Terça',
    3: 'Quarta',
    4: 'Quinta',
    5: 'Sexta',
    6: 'Sábado',
};

type SyncPreviewResult = {
    futureSessions: number;
    toKeep: number;
    toCancel: number;
    cancelDetails: Array<{ id: number; date: string }>;
};

type Props = {
    visible: boolean;
    onClose: () => void;
    onSuccess: () => void;
    taskId: number;
    taskTitle: string;
    newDaysOfWeek: string[];
};

export default function SyncSessionsModal({
    visible,
    onClose,
    onSuccess,
    taskId,
    taskTitle,
    newDaysOfWeek,
}: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [loading, setLoading] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [previewData, setPreviewData] = useState<SyncPreviewResult | null>(null);

    useEffect(() => {
        if (visible && taskId) {
            loadPreview();
        }
    }, [visible, taskId]);

    const loadPreview = async () => {
        setLoading(true);
        try {
            const res = await api.post('/training-sessions/sync', {
                taskId,
                action: 'preview',
                newDaysOfWeek,
            });
            const data = res.data?.data || res.data;
            setPreviewData(data);
        } catch (error: any) {
            Alert.alert('Erro', 'Não foi possível verificar sessões');
            onClose();
        } finally {
            setLoading(false);
        }
    };

    const handleConfirm = async () => {
        setConfirming(true);
        try {
            const res = await api.post('/training-sessions/sync', {
                taskId,
                action: 'confirm',
                newDaysOfWeek,
            });
            const data = res.data?.data || res.data;
            Alert.alert('Sucesso', data.message || 'Sessões sincronizadas!');
            onSuccess();
            onClose();
        } catch (error: any) {
            Alert.alert('Erro', error.response?.data?.message || 'Falha ao sincronizar');
        } finally {
            setConfirming(false);
        }
    };

    const handleSkip = () => {
        Alert.alert('Info', 'Sessões futuras mantidas sem alteração.');
        onSuccess();
        onClose();
    };

    return (
        <DismissableModal visible={visible} onClose={onClose} contentStyle={styles.modal}>
            <View style={{ flex: 1 }}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerIcon}>
                        <Feather name="refresh-cw" size={20} color="#f59e0b" />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.title}>Sincronizar Sessões</Text>
                        <Text style={styles.subtitle} numberOfLines={1}>{taskTitle}</Text>
                    </View>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Content */}
                <ScrollView style={styles.content}>
                    {loading ? (
                        <View style={styles.loadingContainer}>
                            <ActivityIndicator size="large" color={theme.colors.primary} />
                            <Text style={styles.loadingText}>Verificando sessões futuras...</Text>
                        </View>
                    ) : previewData ? (
                        <>
                            {/* Warning Banner */}
                            <View style={styles.warningBanner}>
                                <Feather name="alert-triangle" size={18} color="#f59e0b" />
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                    <Text style={styles.warningTitle}>Dias de treino alterados</Text>
                                    <Text style={styles.warningText}>
                                        Existem <Text style={styles.bold}>{previewData.futureSessions}</Text> sessões agendadas.
                                        {previewData.toCancel > 0 && (
                                            <Text>
                                                {' '}Deseja excluir <Text style={styles.dangerBold}>{previewData.toCancel}</Text> sessões em dias removidos?
                                            </Text>
                                        )}
                                    </Text>
                                </View>
                            </View>

                            {/* Stats Grid */}
                            <View style={styles.statsGrid}>
                                <View style={[styles.statCard, styles.keepCard]}>
                                    <Feather name="check-circle" size={20} color="#22c55e" />
                                    <Text style={[styles.statValue, { color: '#22c55e' }]}>{previewData.toKeep}</Text>
                                    <Text style={styles.statLabel}>Mantidas</Text>
                                </View>
                                <View style={[styles.statCard, styles.cancelCard]}>
                                    <Feather name="x-circle" size={20} color="#ef4444" />
                                    <Text style={[styles.statValue, { color: '#ef4444' }]}>{previewData.toCancel}</Text>
                                    <Text style={styles.statLabel}>Excluídas</Text>
                                </View>
                            </View>

                            {/* Sessions to cancel */}
                            {previewData.toCancel > 0 && previewData.cancelDetails?.length > 0 && (
                                <View style={styles.detailsBox}>
                                    <Text style={styles.detailsTitle}>Sessões que serão excluídas:</Text>
                                    {previewData.cancelDetails.slice(0, 5).map((session) => {
                                        const date = new Date(session.date + 'T12:00:00');
                                        const dayName = WEEKDAYS_PT[date.getDay()];
                                        return (
                                            <View key={session.id} style={styles.detailRow}>
                                                <Feather name="calendar" size={12} color="#ef4444" />
                                                <Text style={styles.detailText}>
                                                    {dayName}, {date.toLocaleDateString('pt-BR')}
                                                </Text>
                                            </View>
                                        );
                                    })}
                                    {previewData.cancelDetails.length > 5 && (
                                        <Text style={styles.moreText}>
                                            +{previewData.cancelDetails.length - 5} mais...
                                        </Text>
                                    )}
                                </View>
                            )}
                        </>
                    ) : null}
                </ScrollView>

                {/* Footer */}
                {!loading && previewData && (
                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={[styles.footerButton, styles.outlineButton]}
                            onPress={handleSkip}
                            disabled={confirming}
                        >
                            <Text style={styles.outlineButtonText}>Manter Sessões</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.footerButton,
                                previewData.toCancel > 0 ? styles.dangerButton : styles.primaryButton,
                                (confirming || previewData.toCancel === 0) && styles.disabledButton,
                            ]}
                            onPress={handleConfirm}
                            disabled={confirming || previewData.toCancel === 0}
                        >
                            {confirming ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <>
                                    <Feather name="refresh-cw" size={16} color="#fff" />
                                    <Text style={styles.primaryButtonText}>
                                        {previewData.toCancel === 0 ? 'Nada a excluir' : `Excluir ${previewData.toCancel}`}
                                    </Text>
                                </>
                            )}
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    modal: {
        // DismissableModal handles container style
        backgroundColor: theme.colors.surface,
        maxHeight: '90%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        backgroundColor: '#f59e0b15',
    },
    headerIcon: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: '#f59e0b25',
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
    },
    loadingContainer: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    loadingText: {
        fontSize: 13,
        color: theme.colors.muted,
        marginTop: 12,
    },
    warningBanner: {
        flexDirection: 'row',
        padding: 12,
        borderRadius: 12,
        backgroundColor: '#f59e0b15',
        borderWidth: 1,
        borderColor: '#f59e0b30',
        marginBottom: 16,
    },
    warningTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    warningText: {
        fontSize: 12,
        color: theme.colors.muted,
        marginTop: 4,
        lineHeight: 18,
    },
    bold: {
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    dangerBold: {
        fontWeight: '700',
        color: '#ef4444',
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 16,
    },
    statCard: {
        flex: 1,
        alignItems: 'center',
        padding: 14,
        borderRadius: 12,
        borderWidth: 1,
    },
    keepCard: {
        backgroundColor: '#22c55e15',
        borderColor: '#22c55e30',
    },
    cancelCard: {
        backgroundColor: '#ef444415',
        borderColor: '#ef444430',
    },
    statValue: {
        fontSize: 24,
        fontWeight: '700',
        marginTop: 4,
    },
    statLabel: {
        fontSize: 11,
        color: theme.colors.muted,
        marginTop: 2,
    },
    detailsBox: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 10,
        padding: 12,
    },
    detailsTitle: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 8,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 4,
    },
    detailText: {
        fontSize: 12,
        color: '#ef4444',
    },
    moreText: {
        fontSize: 11,
        color: theme.colors.muted,
        marginTop: 4,
        fontStyle: 'italic',
    },
    footer: {
        flexDirection: 'row',
        gap: 10,
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        backgroundColor: theme.colors.surfaceMuted + '30',
    },
    footerButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 12,
        borderRadius: 10,
    },
    outlineButton: {
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: 'transparent',
    },
    outlineButtonText: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    primaryButton: {
        backgroundColor: theme.colors.primary,
    },
    dangerButton: {
        backgroundColor: '#ef4444',
    },
    primaryButtonText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#fff',
    },
    disabledButton: {
        opacity: 0.5,
    },
});

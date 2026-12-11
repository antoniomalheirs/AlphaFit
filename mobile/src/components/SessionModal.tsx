import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Alert, ActivityIndicator
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

import { Session } from '../lib/types';

type Props = {
    visible: boolean;
    session: Session | null;
    onClose: () => void;
    onUpdated: () => void;
};

const TRAINING_TYPES: Record<string, { emoji: string; color: string; label: string }> = {
    COSTAS: { emoji: '🔙', color: '#8b5cf6', label: 'Costas' },
    PEITO: { emoji: '💪', color: '#ef4444', label: 'Peito' },
    PERNAS: { emoji: '🦵', color: '#22c55e', label: 'Pernas' },
    OMBRO: { emoji: '🤷', color: '#f97316', label: 'Ombro' },
    BRACOS: { emoji: '💪', color: '#06b6d4', label: 'Braços' },
    CORE: { emoji: '🧘', color: '#eab308', label: 'Core' },
    CARDIO: { emoji: '❤️', color: '#ec4899', label: 'Cardio' },
    CORPO_TODO: { emoji: '🏋️', color: '#3b82f6', label: 'Full Body' },
    GERAL: { emoji: '📋', color: '#64748b', label: 'Geral' },
};

export default function SessionModal({ visible, session, onClose, onUpdated }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [completing, setCompleting] = useState(false);
    const [notes, setNotes] = useState('');
    const [duration, setDuration] = useState('45');

    if (!session) return null;

    const tt = session.clientTask?.trainingType || 'GERAL';
    const meta = TRAINING_TYPES[tt] || TRAINING_TYPES.GERAL;
    const isCompleted = session.status === 'COMPLETED';
    const isSkipped = session.status === 'SKIPPED';

    const formatDate = (dateStr: string) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('pt-BR', {
            weekday: 'long',
            day: '2-digit',
            month: 'long'
        });
    };

    const formatTime = (dateStr: string) => {
        const d = new Date(dateStr);
        return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    };

    const handleComplete = async () => {
        setCompleting(true);
        try {
            await api.put(`/training-sessions/${session.id}?action=complete`, {
                durationMinutes: parseInt(duration) || 45,
                notes: notes.trim() || null,
            });
            Alert.alert('🎉 Parabéns!', 'Treino concluído!');
            onUpdated();
            onClose();
        } catch (error) {
            Alert.alert('Erro', 'Falha ao concluir treino');
        } finally {
            setCompleting(false);
        }
    };

    const handleSkip = async () => {
        Alert.alert('Pular sessão?', 'Você poderá remarcar depois.', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Pular',
                onPress: async () => {
                    try {
                        await api.put(`/training-sessions/${session.id}`, { status: 'SKIPPED' });
                        onUpdated();
                        onClose();
                    } catch (e) {
                        Alert.alert('Erro', 'Falha ao pular sessão');
                    }
                }
            }
        ]);
    };

    const handleDelete = async () => {
        Alert.alert('Excluir sessão?', 'Esta ação não pode ser desfeita.', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Excluir',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await api.delete(`/training-sessions/${session.id}`);
                        onUpdated();
                        onClose();
                    } catch (e) {
                        Alert.alert('Erro', 'Falha ao excluir');
                    }
                }
            }
        ]);
    };

    return (
        <DismissableModal visible={visible} onClose={onClose} contentStyle={styles.modal}>
            <View>
                {/* Header */}
                <View style={styles.header}>
                    <View style={{ flex: 1 }}>
                        <View style={[styles.typeBadge, { backgroundColor: meta.color + '20' }]}>
                            <Text style={[styles.typeBadgeText, { color: meta.color }]}>
                                {meta.emoji} {meta.label}
                            </Text>
                        </View>
                        <Text style={styles.title}>{session.clientTask?.title || 'Treino'}</Text>
                        {session.clientTask?.client?.name && (
                            <Text style={styles.subtitle}>
                                Cliente: {session.clientTask.client.name}
                            </Text>
                        )}
                    </View>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                <ScrollView style={styles.content}>
                    {/* DateTime */}
                    <View style={styles.dateCard}>
                        <Feather name="calendar" size={18} color={theme.colors.primary} />
                        <View>
                            <Text style={styles.dateText}>{formatDate(session.scheduledAt || session.date)}</Text>
                            <Text style={styles.timeText}>{formatTime(session.scheduledAt || session.date)}</Text>
                        </View>
                    </View>

                    {/* Status Badge */}
                    <View style={[
                        styles.statusBadge,
                        isCompleted ? styles.statusCompleted :
                            isSkipped ? styles.statusSkipped : styles.statusScheduled
                    ]}>
                        <Feather
                            name={isCompleted ? "check-circle" : isSkipped ? "x-circle" : "clock"}
                            size={16}
                            color={isCompleted ? theme.colors.success : isSkipped ? theme.colors.danger : '#f59e0b'}
                        />
                        <Text style={[
                            styles.statusText,
                            isCompleted ? styles.statusTextCompleted :
                                isSkipped ? styles.statusTextSkipped : styles.statusTextScheduled
                        ]}>
                            {isCompleted ? 'Concluído' : isSkipped ? 'Pulado' : 'Agendado'}
                        </Text>
                    </View>

                    {/* Completion form */}
                    {!isCompleted && !isSkipped && (
                        <View style={styles.completeForm}>
                            <Text style={styles.formTitle}>Finalizar Treino</Text>

                            <View style={styles.field}>
                                <Text style={styles.label}>Duração (min)</Text>
                                <TextInput
                                    style={styles.input}
                                    value={duration}
                                    onChangeText={setDuration}
                                    keyboardType="number-pad"
                                    placeholder="45"
                                    placeholderTextColor={theme.colors.muted}
                                />
                            </View>

                            <View style={styles.field}>
                                <Text style={styles.label}>Observações</Text>
                                <TextInput
                                    style={[styles.input, styles.textarea]}
                                    value={notes}
                                    onChangeText={setNotes}
                                    placeholder="Como foi o treino..."
                                    placeholderTextColor={theme.colors.muted}
                                    multiline
                                    numberOfLines={3}
                                />
                            </View>

                            <TouchableOpacity
                                style={styles.completeBtn}
                                onPress={handleComplete}
                                disabled={completing}
                            >
                                {completing ? (
                                    <ActivityIndicator size="small" color="#fff" />
                                ) : (
                                    <>
                                        <Feather name="check" size={18} color="#fff" />
                                        <Text style={styles.completeBtnText}>Concluir Treino</Text>
                                    </>
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity style={styles.skipBtn} onPress={handleSkip}>
                                <Text style={styles.skipBtnText}>Pular sessão</Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* Completed info */}
                    {isCompleted && (
                        <View style={styles.completedInfo}>
                            {session.durationMinutes && (
                                <View style={styles.infoRow}>
                                    <Feather name="clock" size={16} color={theme.colors.muted} />
                                    <Text style={styles.infoText}>
                                        Duração: {session.durationMinutes} min
                                    </Text>
                                </View>
                            )}
                            {session.notes && (
                                <View style={styles.notesBox}>
                                    <Text style={styles.notesLabel}>Notas</Text>
                                    <Text style={styles.notesText}>{session.notes}</Text>
                                </View>
                            )}
                        </View>
                    )}

                    {/* Delete */}
                    <View style={styles.dangerZone}>
                        <TouchableOpacity style={styles.dangerBtn} onPress={handleDelete}>
                            <Feather name="trash-2" size={18} color={theme.colors.danger} />
                            <Text style={[styles.dangerBtnText, { color: theme.colors.danger }]}>
                                Excluir sessão
                            </Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    modal: { backgroundColor: theme.colors.surface, maxHeight: '85%' },
    header: { flexDirection: 'row', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
    typeBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, alignSelf: 'flex-start', marginBottom: 6 },
    typeBadgeText: { fontSize: 11, fontWeight: '600' },
    title: { fontSize: 18, fontWeight: '700', color: theme.colors.foreground },
    subtitle: { fontSize: 12, color: theme.colors.muted, marginTop: 2 },
    content: { padding: 16 },
    dateCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: theme.colors.surfaceMuted, borderRadius: 12, padding: 12, marginBottom: 16 },
    dateText: { fontSize: 14, fontWeight: '600', color: theme.colors.foreground, textTransform: 'capitalize' },
    timeText: { fontSize: 12, color: theme.colors.muted },
    statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 99, alignSelf: 'flex-start', marginBottom: 20 },
    statusCompleted: { backgroundColor: theme.colors.success + '20' },
    statusSkipped: { backgroundColor: theme.colors.danger + '20' },
    statusScheduled: { backgroundColor: '#f59e0b20' },
    statusText: { fontSize: 12, fontWeight: '600' },
    statusTextCompleted: { color: theme.colors.success },
    statusTextSkipped: { color: theme.colors.danger },
    statusTextScheduled: { color: '#f59e0b' },
    completeForm: { backgroundColor: theme.colors.surfaceMuted + '60', borderRadius: 16, padding: 16, marginBottom: 20 },
    formTitle: { fontSize: 14, fontWeight: '700', color: theme.colors.foreground, marginBottom: 12 },
    field: { marginBottom: 12 },
    label: { fontSize: 11, fontWeight: '600', color: theme.colors.muted, marginBottom: 4 },
    input: { backgroundColor: theme.colors.surface, borderRadius: 10, borderWidth: 1, borderColor: theme.colors.border, padding: 12, fontSize: 14, color: theme.colors.foreground },
    textarea: { minHeight: 60, textAlignVertical: 'top' },
    completeBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: theme.colors.success, borderRadius: 12, paddingVertical: 14, marginTop: 8 },
    completeBtnText: { fontSize: 14, fontWeight: '700', color: '#fff' },
    skipBtn: { alignItems: 'center', paddingVertical: 12 },
    skipBtnText: { fontSize: 13, color: theme.colors.muted },
    completedInfo: { gap: 12 },
    infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    infoText: { fontSize: 14, color: theme.colors.foreground },
    notesBox: { backgroundColor: theme.colors.surfaceMuted + '60', borderRadius: 10, padding: 12 },
    notesLabel: { fontSize: 11, fontWeight: '600', color: theme.colors.muted, marginBottom: 4 },
    notesText: { fontSize: 13, color: theme.colors.foreground, lineHeight: 18 },
    dangerZone: { marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderTopColor: theme.colors.border },
    dangerBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
    dangerBtnText: { fontSize: 14, fontWeight: '500' },
});

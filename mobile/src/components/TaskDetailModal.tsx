import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Alert, ActivityIndicator
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';
import TaskExercisesModal from './TaskExercisesModal';

const TRAINING_TYPES = [
    { key: 'COSTAS', label: 'Costas', emoji: '🔙', color: '#8b5cf6' },
    { key: 'PEITO', label: 'Peito', emoji: '💪', color: '#ef4444' },
    { key: 'PERNAS', label: 'Pernas', emoji: '🦵', color: '#22c55e' },
    { key: 'OMBRO', label: 'Ombro', emoji: '🤷', color: '#f97316' },
    { key: 'BRACOS', label: 'Braços', emoji: '💪', color: '#06b6d4' },
    { key: 'CORE', label: 'Core', emoji: '🧘', color: '#eab308' },
    { key: 'CARDIO', label: 'Cardio', emoji: '❤️', color: '#ec4899' },
    { key: 'CORPO_TODO', label: 'Full Body', emoji: '🏋️', color: '#3b82f6' },
    { key: 'GERAL', label: 'Geral', emoji: '📋', color: '#64748b' },
];

const WEEK_DAYS = [
    { key: 'MONDAY', label: 'Seg' },
    { key: 'TUESDAY', label: 'Ter' },
    { key: 'WEDNESDAY', label: 'Qua' },
    { key: 'THURSDAY', label: 'Qui' },
    { key: 'FRIDAY', label: 'Sex' },
    { key: 'SATURDAY', label: 'Sáb' },
    { key: 'SUNDAY', label: 'Dom' },
];

type Task = {
    id: number;
    title: string;
    description?: string;
    trainingType?: string;
    daysOfWeek?: string[];
    done: boolean;
};

type Props = {
    visible: boolean;
    task: Task | null;
    clientName: string;
    readOnly?: boolean;
    onClose: () => void;
    onUpdated: () => void;
};

export default function TaskDetailModal({ visible, task, clientName, readOnly = false, onClose, onUpdated }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [isEditing, setIsEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showExercises, setShowExercises] = useState(false);
    const [form, setForm] = useState({
        title: '',
        description: '',
        trainingType: 'GERAL',
        daysOfWeek: [] as string[],
    });

    useEffect(() => {
        if (task) {
            setForm({
                title: task.title || '',
                description: task.description || '',
                trainingType: task.trainingType || 'GERAL',
                daysOfWeek: task.daysOfWeek || [],
            });
            setIsEditing(false);
        }
    }, [task]);

    const toggleDay = (day: string) => {
        setForm(prev => ({
            ...prev,
            daysOfWeek: prev.daysOfWeek.includes(day)
                ? prev.daysOfWeek.filter(d => d !== day)
                : [...prev.daysOfWeek, day]
        }));
    };

    const handleSave = async () => {
        if (!task || !form.title.trim()) return;
        setSaving(true);
        try {
            await api.put(`/client-tasks/${task.id}`, {
                title: form.title.trim(),
                description: form.description.trim() || null,
                trainingType: form.trainingType,
                daysOfWeek: form.daysOfWeek,
            });
            Alert.alert('Sucesso', 'Tarefa atualizada!');
            setIsEditing(false);
            onUpdated();
        } catch (error: any) {
            Alert.alert('Erro', error.response?.data?.message || 'Falha ao atualizar');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!task) return;
        Alert.alert(
            'Excluir tarefa?',
            'Todas as sessões relacionadas serão excluídas.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Excluir',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await api.delete(`/client-tasks/${task.id}`);
                            Alert.alert('Sucesso', 'Tarefa excluída');
                            onUpdated();
                            onClose();
                        } catch (error) {
                            Alert.alert('Erro', 'Falha ao excluir tarefa');
                        }
                    }
                }
            ]
        );
    };

    if (!task) return null;

    const meta = TRAINING_TYPES.find(t => t.key === task.trainingType) || TRAINING_TYPES[8];

    return (
        <>
            <DismissableModal
                visible={visible}
                onClose={onClose}
                contentStyle={styles.modal}
            >
                <View>
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={{ flex: 1 }}>
                            <View style={[styles.typeBadge, { backgroundColor: meta.color + '20' }]}>
                                <Text style={[styles.typeBadgeText, { color: meta.color }]}>
                                    {meta.emoji} {meta.label}
                                </Text>
                            </View>
                            <Text style={styles.title}>{task.title}</Text>
                            <Text style={styles.subtitle}>Cliente: {clientName}</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                            <Feather name="x" size={24} color={theme.colors.muted} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.content}>
                        {/* Quick Actions */}
                        <View style={styles.quickActions}>
                            {!readOnly && (
                                <TouchableOpacity style={styles.quickAction} onPress={() => setIsEditing(!isEditing)}>
                                    <View style={styles.quickActionIcon}>
                                        <Feather name="edit-2" size={20} color={theme.colors.primary} />
                                    </View>
                                    <Text style={styles.quickActionLabel}>Editar</Text>
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity style={styles.quickAction} onPress={() => setShowExercises(true)}>
                                <View style={styles.quickActionIcon}>
                                    <MaterialCommunityIcons name="dumbbell" size={20} color={theme.colors.success} />
                                </View>
                                <Text style={styles.quickActionLabel}>Exercícios</Text>
                            </TouchableOpacity>
                            {!readOnly && (
                                <TouchableOpacity style={styles.quickAction}>
                                    <View style={styles.quickActionIcon}>
                                        <Feather name="calendar" size={20} color={theme.colors.primary} />
                                    </View>
                                    <Text style={styles.quickActionLabel}>Sessões</Text>
                                </TouchableOpacity>
                            )}
                        </View>

                        {isEditing ? (
                            <View style={styles.form}>
                                <View style={styles.field}>
                                    <Text style={styles.label}>Título</Text>
                                    <TextInput
                                        style={styles.input}
                                        value={form.title}
                                        onChangeText={v => setForm(p => ({ ...p, title: v }))}
                                        placeholder="Título da tarefa"
                                        placeholderTextColor={theme.colors.muted}
                                    />
                                </View>

                                <View style={styles.field}>
                                    <Text style={styles.label}>Tipo de treino</Text>
                                    <View style={styles.chips}>
                                        {TRAINING_TYPES.map(tt => {
                                            const isActive = form.trainingType === tt.key;
                                            return (
                                                <TouchableOpacity
                                                    key={tt.key}
                                                    style={[styles.chip, isActive && { backgroundColor: tt.color + '20', borderColor: tt.color }]}
                                                    onPress={() => setForm(p => ({ ...p, trainingType: tt.key }))}
                                                >
                                                    <Text style={[styles.chipText, isActive && { color: tt.color }]}>
                                                        {tt.emoji} {tt.label}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>

                                <View style={styles.field}>
                                    <Text style={styles.label}>Dias da semana</Text>
                                    <View style={styles.daysRow}>
                                        {WEEK_DAYS.map(day => {
                                            const isActive = form.daysOfWeek.includes(day.key);
                                            return (
                                                <TouchableOpacity
                                                    key={day.key}
                                                    style={[styles.dayBtn, isActive && styles.dayBtnActive]}
                                                    onPress={() => toggleDay(day.key)}
                                                >
                                                    <Text style={[styles.dayText, isActive && styles.dayTextActive]}>
                                                        {day.label}
                                                    </Text>
                                                </TouchableOpacity>
                                            );
                                        })}
                                    </View>
                                </View>

                                <View style={styles.field}>
                                    <Text style={styles.label}>Descrição</Text>
                                    <TextInput
                                        style={[styles.input, styles.textarea]}
                                        value={form.description}
                                        onChangeText={v => setForm(p => ({ ...p, description: v }))}
                                        placeholder="Instruções..."
                                        placeholderTextColor={theme.colors.muted}
                                        multiline
                                        numberOfLines={3}
                                    />
                                </View>

                                <TouchableOpacity
                                    style={styles.saveBtn}
                                    onPress={handleSave}
                                    disabled={saving}
                                >
                                    {saving ? (
                                        <ActivityIndicator size="small" color={theme.colors.primaryForeground} />
                                    ) : (
                                        <Text style={styles.saveBtnText}>Salvar Alterações</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <View style={styles.details}>
                                {/* Days */}
                                <View style={styles.daysSection}>
                                    <Text style={styles.sectionLabel}>Dias de treino</Text>
                                    <View style={styles.daysRowView}>
                                        {WEEK_DAYS.map(day => {
                                            const isActive = task.daysOfWeek?.includes(day.key);
                                            return (
                                                <View key={day.key} style={[styles.dayViewBtn, isActive && styles.dayViewBtnActive]}>
                                                    <Text style={[styles.dayViewText, isActive && styles.dayViewTextActive]}>
                                                        {day.label}
                                                    </Text>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>

                                {/* Description */}
                                {task.description && (
                                    <View style={styles.descBox}>
                                        <Text style={styles.sectionLabel}>Descrição</Text>
                                        <Text style={styles.descText}>{task.description}</Text>
                                    </View>
                                )}
                            </View>
                        )}

                        {/* Danger Zone */}
                        {!readOnly && (
                            <View style={styles.dangerZone}>
                                <TouchableOpacity style={styles.dangerBtn} onPress={handleDelete}>
                                    <Feather name="trash-2" size={18} color={theme.colors.danger} />
                                    <Text style={[styles.dangerBtnText, { color: theme.colors.danger }]}>
                                        Excluir tarefa
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        )}
                    </ScrollView>
                </View>
            </DismissableModal>

            {/* Exercises Modal */}
            <TaskExercisesModal
                visible={showExercises}
                taskId={task?.id || null}
                taskTitle={task?.title || ''}
                readOnly={readOnly}
                onClose={() => setShowExercises(false)}
                onUpdated={onUpdated}
            />
        </>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        maxHeight: '85%',
    },
    header: {
        flexDirection: 'row',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    typeBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
        alignSelf: 'flex-start',
        marginBottom: 6,
    },
    typeBadgeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    title: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    subtitle: {
        fontSize: 12,
        color: theme.colors.muted,
        marginTop: 2,
    },
    content: {
        padding: 16,
    },
    quickActions: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginBottom: 20,
    },
    quickAction: {
        alignItems: 'center',
    },
    quickActionIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: theme.colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    quickActionLabel: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    form: {
        gap: 16,
    },
    field: {
        gap: 6,
    },
    label: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    input: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 12,
        fontSize: 14,
        color: theme.colors.foreground,
    },
    textarea: {
        minHeight: 80,
        textAlignVertical: 'top',
    },
    chips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
    },
    chip: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 99,
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    chipText: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    daysRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    dayBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayBtnActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    dayText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    dayTextActive: {
        color: theme.colors.primaryForeground,
    },
    saveBtn: {
        backgroundColor: theme.colors.primary,
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
    },
    saveBtnText: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.primaryForeground,
    },
    details: {
        gap: 16,
    },
    daysSection: {},
    sectionLabel: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 8,
    },
    daysRowView: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    dayViewBtn: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: theme.colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayViewBtnActive: {
        backgroundColor: theme.colors.success + '20',
    },
    dayViewText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    dayViewTextActive: {
        color: theme.colors.success,
    },
    descBox: {
        backgroundColor: theme.colors.surfaceMuted + '60',
        borderRadius: 10,
        padding: 12,
    },
    descText: {
        fontSize: 13,
        color: theme.colors.foreground,
        lineHeight: 18,
    },
    dangerZone: {
        marginTop: 24,
        paddingTop: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    dangerBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingVertical: 12,
    },
    dangerBtnText: {
        fontSize: 14,
        fontWeight: '500',
    },
});

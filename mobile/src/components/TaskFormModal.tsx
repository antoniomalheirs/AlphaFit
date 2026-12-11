import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Alert, ActivityIndicator
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type TaskForm = {
    title: string;
    description: string;
    daysOfWeek: string[];
    trainingType: string;
};

type Props = {
    visible: boolean;
    clientId: number;
    clientName: string;
    onClose: () => void;
    onSaved: () => void;
};

const TRAINING_TYPES = [
    { key: 'COSTAS', label: 'Costas', emoji: '🔙' },
    { key: 'PEITO', label: 'Peito', emoji: '💪' },
    { key: 'PERNAS', label: 'Pernas', emoji: '🦵' },
    { key: 'OMBRO', label: 'Ombro', emoji: '🤷' },
    { key: 'BRACOS', label: 'Braços', emoji: '💪' },
    { key: 'CORE', label: 'Core', emoji: '🧘' },
    { key: 'CARDIO', label: 'Cardio', emoji: '❤️' },
    { key: 'CORPO_TODO', label: 'Full Body', emoji: '🏋️' },
    { key: 'GERAL', label: 'Geral', emoji: '📋' },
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

const DEFAULT_FORM: TaskForm = {
    title: '',
    description: '',
    daysOfWeek: [],
    trainingType: 'GERAL',
};

export default function TaskFormModal({ visible, clientId, clientName, onClose, onSaved }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [form, setForm] = useState<TaskForm>(DEFAULT_FORM);
    const [saving, setSaving] = useState(false);

    // Reset form when modal opens
    React.useEffect(() => {
        if (visible) {
            setForm(DEFAULT_FORM);
        }
    }, [visible]);

    const updateField = (key: keyof TaskForm, value: any) => {
        setForm(prev => ({ ...prev, [key]: value }));
    };

    const toggleDay = (day: string) => {
        setForm(prev => ({
            ...prev,
            daysOfWeek: prev.daysOfWeek.includes(day)
                ? prev.daysOfWeek.filter(d => d !== day)
                : [...prev.daysOfWeek, day]
        }));
    };

    const handleSubmit = async () => {
        if (!form.title.trim()) {
            Alert.alert('Erro', 'Informe o título da tarefa');
            return;
        }

        setSaving(true);
        try {
            await api.post('/client-tasks', {
                clientId,
                title: form.title.trim(),
                description: form.description.trim() || null,
                trainingType: form.trainingType,
                daysOfWeek: form.daysOfWeek,
            });
            Alert.alert('Sucesso', 'Tarefa criada com sucesso!');
            onSaved();
            onClose();
        } catch (error: any) {
            Alert.alert('Erro', error.response?.data?.message || 'Falha ao criar tarefa');
        } finally {
            setSaving(false);
        }
    };

    return (
        <DismissableModal
            visible={visible}
            onClose={onClose}
            contentStyle={styles.modal}
        >
            <View>
                {/* Header */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.title}>Nova Tarefa</Text>
                        <Text style={styles.subtitle}>
                            Para {clientName.split(' ')[0]}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={onClose} disabled={saving} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Form Content */}
                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    {/* Title */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Título da tarefa *</Text>
                        <TextInput
                            style={styles.input}
                            value={form.title}
                            onChangeText={v => updateField('title', v)}
                            placeholder="Ex: Treino Peito/Tríceps"
                            placeholderTextColor={theme.colors.muted}
                        />
                    </View>

                    {/* Training Type */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Tipo de treino</Text>
                        <View style={styles.chips}>
                            {TRAINING_TYPES.map(tt => {
                                const isActive = form.trainingType === tt.key;
                                return (
                                    <TouchableOpacity
                                        key={tt.key}
                                        style={[
                                            styles.chip,
                                            isActive && styles.chipActive
                                        ]}
                                        onPress={() => updateField('trainingType', tt.key)}
                                    >
                                        <Text style={styles.chipEmoji}>{tt.emoji}</Text>
                                        <Text style={[
                                            styles.chipText,
                                            isActive && styles.chipTextActive
                                        ]}>
                                            {tt.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* Days of Week */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Dias da semana</Text>
                        <View style={styles.daysRow}>
                            {WEEK_DAYS.map(day => {
                                const isActive = form.daysOfWeek.includes(day.key);
                                return (
                                    <TouchableOpacity
                                        key={day.key}
                                        style={[
                                            styles.dayBtn,
                                            isActive && styles.dayBtnActive
                                        ]}
                                        onPress={() => toggleDay(day.key)}
                                    >
                                        <Text style={[
                                            styles.dayText,
                                            isActive && styles.dayTextActive
                                        ]}>
                                            {day.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                        {form.daysOfWeek.length === 0 && (
                            <Text style={styles.warning}>
                                ⚠️ Nenhum dia selecionado
                            </Text>
                        )}
                    </View>

                    {/* Description */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Descrição (opcional)</Text>
                        <TextInput
                            style={[styles.input, styles.textarea]}
                            value={form.description}
                            onChangeText={v => updateField('description', v)}
                            placeholder="Instruções extras, carga sugerida..."
                            placeholderTextColor={theme.colors.muted}
                            multiline
                            numberOfLines={4}
                        />
                    </View>
                </ScrollView>

                {/* Footer */}
                <View style={styles.footer}>
                    <TouchableOpacity
                        style={styles.cancelBtn}
                        onPress={onClose}
                        disabled={saving}
                    >
                        <Text style={styles.cancelBtnText}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.submitBtn, saving && styles.submitBtnDisabled]}
                        onPress={handleSubmit}
                        disabled={saving || !form.title.trim()}
                    >
                        {saving ? (
                            <ActivityIndicator size="small" color={theme.colors.primaryForeground} />
                        ) : (
                            <Text style={styles.submitBtnText}>Criar Tarefa</Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </DismissableModal>
    );
}


const getStyles = (theme: any) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        borderRadius: 24,
        maxHeight: '90%',
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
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
    field: {
        marginBottom: 20,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 8,
    },
    input: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 14,
        fontSize: 15,
        color: theme.colors.foreground,
    },
    textarea: {
        minHeight: 100,
        textAlignVertical: 'top',
    },
    chips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 99,
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    chipActive: {
        backgroundColor: theme.colors.primary + '20',
        borderColor: theme.colors.primary,
    },
    chipEmoji: {
        fontSize: 14,
    },
    chipText: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    chipTextActive: {
        color: theme.colors.primary,
        fontWeight: '600',
    },
    daysRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    dayBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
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
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    dayTextActive: {
        color: theme.colors.primaryForeground,
    },
    warning: {
        fontSize: 11,
        color: '#f59e0b',
        marginTop: 8,
    },
    footer: {
        flexDirection: 'row',
        padding: 16,
        gap: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: theme.colors.surfaceMuted,
        alignItems: 'center',
    },
    cancelBtnText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    submitBtn: {
        flex: 2,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
    },
    submitBtnDisabled: {
        opacity: 0.6,
    },
    submitBtnText: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.primaryForeground,
    },
});

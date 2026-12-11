import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Switch, Alert, ActivityIndicator
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { getCachedUserProfile, getSessionUserId } from '../lib/sessionStore';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type ExerciseForm = {
    id?: number;
    name: string;
    description: string;
    videoUrl: string;
    tips: string;
    primaryMuscle: string;
    secondaryMuscles: string[];
    isPublic: boolean;
};

type Props = {
    visible: boolean;
    exercise?: ExerciseForm | null;
    onClose: () => void;
    onSaved: () => void;
};

const MUSCLE_GROUPS = [
    { key: 'PEITO', label: 'Peito', emoji: '💪' },
    { key: 'COSTAS', label: 'Costas', emoji: '🔙' },
    { key: 'OMBRO', label: 'Ombros', emoji: '🤷' },
    { key: 'BRACOS', label: 'Braços', emoji: '💪' },
    { key: 'PERNAS', label: 'Pernas', emoji: '🦵' },
    { key: 'CORE', label: 'Core', emoji: '🧘' },
    { key: 'GLUTEOS', label: 'Glúteos', emoji: '🍑' },
];

const DEFAULT_FORM: ExerciseForm = {
    name: '',
    description: '',
    videoUrl: '',
    tips: '',
    primaryMuscle: 'PEITO',
    secondaryMuscles: [],
    isPublic: false,
};

export default function ExerciseFormModal({ visible, exercise, onClose, onSaved }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [form, setForm] = useState<ExerciseForm>(exercise || DEFAULT_FORM);
    const [saving, setSaving] = useState(false);
    const [showMuscleSelector, setShowMuscleSelector] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);

    // Check user role
    React.useEffect(() => {
        const checkRole = async () => {
            try {
                const ownerId = await getSessionUserId();
                const user = ownerId ? await getCachedUserProfile(ownerId) : null;
                setIsAdmin(user?.role === 'ADMIN');
            } catch { setIsAdmin(false); }
        };
        checkRole();
    }, []);

    // Reset form when modal opens
    React.useEffect(() => {
        if (visible && exercise) {
            setForm(exercise); // Direct mapping now that keys match
        } else if (visible) {
            setForm(DEFAULT_FORM);
        }
    }, [visible, exercise]);

    const updateField = <K extends keyof ExerciseForm>(key: K, value: ExerciseForm[K]) => {
        setForm(prev => ({ ...prev, [key]: value }));
    };

    const toggleSecondary = (muscle: string) => {
        setForm(prev => ({
            ...prev,
            secondaryMuscles: prev.secondaryMuscles.includes(muscle)
                ? prev.secondaryMuscles.filter(m => m !== muscle)
                : [...prev.secondaryMuscles, muscle]
        }));
    };

    const handleSubmit = async () => {
        if (!form.name.trim()) {
            Alert.alert('Erro', 'Informe o nome do exercício');
            return;
        }

        // Keys are already in Portuguese/Backend format
        const payload = {
            ...form,
        };

        setSaving(true);
        try {
            if (form.id) {
                // Backend expects PUT for updates
                await api.put(`/exercise-templates/${form.id}`, payload);
            } else {
                await api.post('/exercise-templates', payload);
            }
            Alert.alert('Sucesso', form.id ? 'Exercício atualizado!' : 'Exercício criado!');
            onSaved();
            onClose();
        } catch (error: any) {
            Alert.alert('Erro', error.response?.data?.message || 'Falha ao salvar');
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
                    <Text style={styles.title}>
                        {form.id ? 'Editar Exercício' : 'Novo Exercício'}
                    </Text>
                    <TouchableOpacity onPress={onClose} disabled={saving} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Form Content */}
                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    {/* Name */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Nome do exercício *</Text>
                        <TextInput
                            style={styles.input}
                            value={form.name}
                            onChangeText={v => updateField('name', v)}
                            placeholder="Ex: Supino reto"
                            placeholderTextColor={theme.colors.muted}
                        />
                    </View>

                    {/* Description */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Descrição</Text>
                        <TextInput
                            style={[styles.input, styles.textarea]}
                            value={form.description}
                            onChangeText={v => updateField('description', v)}
                            placeholder="Descreva o exercício..."
                            placeholderTextColor={theme.colors.muted}
                            multiline
                            numberOfLines={3}
                        />
                    </View>

                    {/* Video URL */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Link do vídeo</Text>
                        <TextInput
                            style={styles.input}
                            value={form.videoUrl}
                            onChangeText={v => updateField('videoUrl', v)}
                            placeholder="https://youtube.com/..."
                            placeholderTextColor={theme.colors.muted}
                            keyboardType="url"
                            autoCapitalize="none"
                        />
                    </View>

                    {/* Primary Muscle */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Músculo Principal *</Text>
                        <TouchableOpacity
                            style={styles.selector}
                            onPress={() => setShowMuscleSelector(true)}
                        >
                            <Text style={styles.selectorText}>
                                {MUSCLE_GROUPS.find(m => m.key === form.primaryMuscle)?.emoji}{' '}
                                {MUSCLE_GROUPS.find(m => m.key === form.primaryMuscle)?.label}
                            </Text>
                            <Feather name="chevron-down" size={18} color={theme.colors.muted} />
                        </TouchableOpacity>
                    </View>

                    {/* Secondary Muscles */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Músculos Secundários</Text>
                        <View style={styles.muscleChips}>
                            {MUSCLE_GROUPS.map(mg => {
                                const active = form.secondaryMuscles.includes(mg.key);
                                return (
                                    <TouchableOpacity
                                        key={mg.key}
                                        style={[
                                            styles.muscleChip,
                                            active && styles.muscleChipActive
                                        ]}
                                        onPress={() => toggleSecondary(mg.key)}
                                    >
                                        <Text style={[
                                            styles.muscleChipText,
                                            active && styles.muscleChipTextActive
                                        ]}>
                                            {mg.emoji} {mg.label}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* Tips */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Dicas de execução</Text>
                        <TextInput
                            style={[styles.input, styles.textarea]}
                            value={form.tips}
                            onChangeText={v => updateField('tips', v)}
                            placeholder="Dicas para executar corretamente..."
                            placeholderTextColor={theme.colors.muted}
                            multiline
                            numberOfLines={3}
                        />
                    </View>

                    {/* Is Public - Only for ADMINs */}
                    {isAdmin && (
                        <View style={styles.switchRow}>
                            <View>
                                <Text style={styles.switchLabel}>Exercício público</Text>
                                <Text style={styles.switchHint}>
                                    Outros treinadores poderão usar
                                </Text>
                            </View>
                            <Switch
                                value={form.isPublic}
                                onValueChange={v => updateField('isPublic', v)}
                                trackColor={{ false: theme.colors.surfaceMuted, true: theme.colors.primary + '50' }}
                                thumbColor={form.isPublic ? theme.colors.primary : theme.colors.muted}
                            />
                        </View>
                    )}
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
                        disabled={saving || !form.name.trim()}
                    >
                        {saving ? (
                            <ActivityIndicator size="small" color={theme.colors.primaryForeground} />
                        ) : (
                            <Text style={styles.submitBtnText}>
                                {form.id ? 'Salvar Alterações' : 'Criar Exercício'}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>

            {/* Muscle Selector Modal */}
            <Modal
                visible={showMuscleSelector}
                transparent
                animationType="fade"
                onRequestClose={() => setShowMuscleSelector(false)}
            >
                <TouchableOpacity
                    style={styles.selectorOverlay}
                    activeOpacity={1}
                    onPress={() => setShowMuscleSelector(false)}
                >
                    <View style={styles.selectorModal}>
                        <Text style={styles.selectorTitle}>Selecione o músculo principal</Text>
                        {MUSCLE_GROUPS.map(mg => (
                            <TouchableOpacity
                                key={mg.key}
                                style={[
                                    styles.selectorOption,
                                    form.primaryMuscle === mg.key && styles.selectorOptionActive
                                ]}
                                onPress={() => {
                                    updateField('primaryMuscle', mg.key);
                                    setShowMuscleSelector(false);
                                }}
                            >
                                <Text style={styles.selectorOptionText}>
                                    {mg.emoji} {mg.label}
                                </Text>
                                {form.primaryMuscle === mg.key && (
                                    <Feather name="check" size={18} color={theme.colors.primary} />
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                </TouchableOpacity>
            </Modal>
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
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    content: {
        padding: 16,
    },
    field: {
        marginBottom: 16,
    },
    label: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 6,
    },
    input: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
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
    selector: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 12,
    },
    selectorText: {
        fontSize: 14,
        color: theme.colors.foreground,
    },
    muscleChips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    muscleChip: {
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 99,
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    muscleChipActive: {
        backgroundColor: theme.colors.primary + '20',
        borderColor: theme.colors.primary,
    },
    muscleChipText: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    muscleChipTextActive: {
        color: theme.colors.primary,
        fontWeight: '600',
    },
    switchRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    switchLabel: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
    switchHint: {
        fontSize: 11,
        color: theme.colors.muted,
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
    selectorOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.5)',
        justifyContent: 'center',
        padding: 24,
    },
    selectorModal: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        padding: 16,
    },
    selectorTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 12,
    },
    selectorOption: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 8,
        borderRadius: 8,
    },
    selectorOptionActive: {
        backgroundColor: theme.colors.primary + '15',
    },
    selectorOptionText: {
        fontSize: 14,
        color: theme.colors.foreground,
    },
});

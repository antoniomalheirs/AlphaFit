import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Alert, ActivityIndicator
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type AssessmentForm = {
    date: string;
    weightKg: string;
    heightCm: string;
    bodyFatPercent: string;
    //    muscleMassKg: string;
    waistCm: string;
    chestCm: string;
    hipCm: string;
    armCm: string;
    thighCm: string;
    notes: string;
};

type Props = {
    visible: boolean;
    clientId: number;
    onClose: () => void;
    onSaved: () => void;
};

const DEFAULT_FORM: AssessmentForm = {
    date: new Date().toISOString().split('T')[0],
    weightKg: '',
    heightCm: '',
    bodyFatPercent: '',
    //    muscleMassKg: '',
    waistCm: '',
    chestCm: '',
    hipCm: '',
    armCm: '',
    thighCm: '',
    notes: '',
};

export default function AssessmentFormModal({ visible, clientId, onClose, onSaved }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [form, setForm] = useState<AssessmentForm>(DEFAULT_FORM);
    const [saving, setSaving] = useState(false);

    // Reset form when modal opens
    React.useEffect(() => {
        if (visible) {
            setForm({
                ...DEFAULT_FORM,
                date: new Date().toISOString().split('T')[0],
            });
        }
    }, [visible]);

    const updateField = (key: keyof AssessmentForm, value: string) => {
        setForm(prev => ({ ...prev, [key]: value }));
    };

    const handleSubmit = async () => {
        setSaving(true);
        try {
            const payload = {
                clientId,
                assessmentDate: form.date, // Backend expects assessmentDate
                weightKg: form.weightKg ? parseFloat(form.weightKg) : undefined,
                heightCm: form.heightCm ? parseFloat(form.heightCm) : undefined,
                bodyFatPct: form.bodyFatPercent ? parseFloat(form.bodyFatPercent) : undefined,
                // muscleMassKg: form.muscleMassKg ? parseFloat(form.muscleMassKg) : undefined,
                waistCm: form.waistCm ? parseFloat(form.waistCm) : undefined,
                chestCm: form.chestCm ? parseFloat(form.chestCm) : undefined,
                hipCm: form.hipCm ? parseFloat(form.hipCm) : undefined,
                armCm: form.armCm ? parseFloat(form.armCm) : undefined,
                thighCm: form.thighCm ? parseFloat(form.thighCm) : undefined,
                notes: form.notes.trim() || undefined,
            };

            await api.post(`/clients/${clientId}/assessments`, payload);
            Alert.alert('Sucesso', 'Avaliação registrada!');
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
                    <View style={styles.headerIcon}>
                        <MaterialCommunityIcons name="scale-bathroom" size={20} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.title}>Nova Avaliação Física</Text>
                    <TouchableOpacity onPress={onClose} disabled={saving} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Form Content */}
                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    {/* Date */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Data da avaliação</Text>
                        <TextInput
                            style={styles.input}
                            value={form.date}
                            onChangeText={v => updateField('date', v)}
                            placeholder="AAAA-MM-DD"
                            placeholderTextColor={theme.colors.muted}
                        />
                    </View>

                    {/* Main Measurements Row */}
                    <Text style={styles.sectionTitle}>📊 Medidas Principais</Text>
                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Peso (kg)</Text>
                            <TextInput
                                style={styles.input}
                                value={form.weightKg}
                                onChangeText={v => updateField('weightKg', v)}
                                placeholder="80.5"
                                placeholderTextColor={theme.colors.muted}
                                keyboardType="decimal-pad"
                            />
                        </View>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Altura (cm)</Text>
                            <TextInput
                                style={styles.input}
                                value={form.heightCm}
                                onChangeText={v => updateField('heightCm', v)}
                                placeholder="175"
                                placeholderTextColor={theme.colors.muted}
                                keyboardType="decimal-pad"
                            />
                        </View>
                    </View>

                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>% Gordura</Text>
                            <TextInput
                                style={styles.input}
                                value={form.bodyFatPercent}
                                onChangeText={v => updateField('bodyFatPercent', v)}
                                placeholder="15.5"
                                placeholderTextColor={theme.colors.muted}
                                keyboardType="decimal-pad"
                            />
                        </View>
                        <View style={[styles.field, { flex: 1 }]}>
                            {/* Spacer */}
                        </View>
                    </View>

                    {/* Circumferences */}
                    <Text style={styles.sectionTitle}>📏 Circunferências</Text>
                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Cintura (cm)</Text>
                            <TextInput
                                style={styles.input}
                                value={form.waistCm}
                                onChangeText={v => updateField('waistCm', v)}
                                placeholder="85"
                                placeholderTextColor={theme.colors.muted}
                                keyboardType="decimal-pad"
                            />
                        </View>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Peito (cm)</Text>
                            <TextInput
                                style={styles.input}
                                value={form.chestCm}
                                onChangeText={v => updateField('chestCm', v)}
                                placeholder="100"
                                placeholderTextColor={theme.colors.muted}
                                keyboardType="decimal-pad"
                            />
                        </View>
                    </View>

                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Quadril (cm)</Text>
                            <TextInput
                                style={styles.input}
                                value={form.hipCm}
                                onChangeText={v => updateField('hipCm', v)}
                                placeholder="95"
                                placeholderTextColor={theme.colors.muted}
                                keyboardType="decimal-pad"
                            />
                        </View>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Braço (cm)</Text>
                            <TextInput
                                style={styles.input}
                                value={form.armCm}
                                onChangeText={v => updateField('armCm', v)}
                                placeholder="35"
                                placeholderTextColor={theme.colors.muted}
                                keyboardType="decimal-pad"
                            />
                        </View>
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Coxa (cm)</Text>
                        <TextInput
                            style={styles.input}
                            value={form.thighCm}
                            onChangeText={v => updateField('thighCm', v)}
                            placeholder="55"
                            placeholderTextColor={theme.colors.muted}
                            keyboardType="decimal-pad"
                        />
                    </View>

                    {/* Notes */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Observações</Text>
                        <TextInput
                            style={[styles.input, styles.textarea]}
                            value={form.notes}
                            onChangeText={v => updateField('notes', v)}
                            placeholder="Anotações sobre a avaliação..."
                            placeholderTextColor={theme.colors.muted}
                            multiline
                            numberOfLines={3}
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
                        disabled={saving}
                    >
                        {saving ? (
                            <ActivityIndicator size="small" color={theme.colors.primaryForeground} />
                        ) : (
                            <Text style={styles.submitBtnText}>Salvar Avaliação</Text>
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
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    headerIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        flex: 1,
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    content: {
        padding: 16,
    },
    sectionTitle: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginTop: 8,
        marginBottom: 12,
    },
    field: {
        marginBottom: 12,
    },
    label: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 4,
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
        minHeight: 70,
        textAlignVertical: 'top',
    },
    row: {
        flexDirection: 'row',
        gap: 10,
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

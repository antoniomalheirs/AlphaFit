import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Alert, ActivityIndicator
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type Assessment = {
    id: number;
    date: string;
    clientId: number;
    weightKg?: number;
    heightCm?: number;
    bodyFatPercent?: number;
    // muscleMassKg?: number;
    waistCm?: number;
    chestCm?: number;
    hipCm?: number;
    armCm?: number;
    thighCm?: number;
    notes?: string;
};

type Props = {
    visible: boolean;
    assessment: Assessment | null;
    onClose: () => void;
    onUpdated: () => void;
};

export default function AssessmentDetailModal({ visible, assessment, onClose, onUpdated }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [isEditing, setIsEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        weightKg: '',
        heightCm: '',
        bodyFatPercent: '',
        // muscleMassKg: '',
        waistCm: '',
        chestCm: '',
        hipCm: '',
        armCm: '',
        thighCm: '',
        notes: '',
    });

    useEffect(() => {
        if (assessment) {
            setForm({
                weightKg: assessment.weightKg?.toString() || '',
                heightCm: assessment.heightCm?.toString() || '',
                bodyFatPercent: assessment.bodyFatPercent?.toString() || '',
                // muscleMassKg: assessment.muscleMassKg?.toString() || '',
                waistCm: assessment.waistCm?.toString() || '',
                chestCm: assessment.chestCm?.toString() || '',
                hipCm: assessment.hipCm?.toString() || '',
                armCm: assessment.armCm?.toString() || '',
                thighCm: assessment.thighCm?.toString() || '',
                notes: assessment.notes || '',
            });
            setIsEditing(false);
        }
    }, [assessment]);

    const parseNum = (val: string): number | null => {
        const n = parseFloat(val);
        return isNaN(n) ? null : n;
    };

    const handleSave = async () => {
        if (!assessment) return;
        setSaving(true);
        try {
            await api.put(`/clients/${assessment.clientId}/assessments/${assessment.id}`, {
                weightKg: parseNum(form.weightKg),
                heightCm: parseNum(form.heightCm),
                bodyFatPct: parseNum(form.bodyFatPercent),
                // muscleMassKg: parseNum(form.muscleMassKg),
                waistCm: parseNum(form.waistCm),
                chestCm: parseNum(form.chestCm),
                hipCm: parseNum(form.hipCm),
                armCm: parseNum(form.armCm),
                thighCm: parseNum(form.thighCm),
                notes: form.notes.trim() || null,
            });
            Alert.alert('Sucesso', 'Avaliação atualizada!');
            setIsEditing(false);
            onUpdated();
        } catch (error: any) {
            Alert.alert('Erro', 'Falha ao atualizar');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!assessment) return;
        Alert.alert('Excluir avaliação?', 'Esta ação não pode ser desfeita.', [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Excluir',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await api.delete(`/clients/${assessment.clientId}/assessments/${assessment.id}`);
                        Alert.alert('Sucesso', 'Avaliação excluída');
                        onUpdated();
                        onClose();
                    } catch (error) {
                        Alert.alert('Erro', 'Falha ao excluir');
                    }
                }
            }
        ]);
    };

    if (!assessment) return null;

    const calcBMI = () => {
        if (!assessment.weightKg || !assessment.heightCm) return null;
        const h = assessment.heightCm / 100;
        return (assessment.weightKg / (h * h)).toFixed(1);
    };

    return (
        <DismissableModal visible={visible} onClose={onClose} contentStyle={styles.modal}>
            <View>
                {/* Header */}
                <View style={styles.header}>
                    <View>
                        <Text style={styles.title}>Avaliação Física</Text>
                        <Text style={styles.date}>
                            {new Date(assessment.date).toLocaleDateString('pt-BR', {
                                day: '2-digit', month: 'long', year: 'numeric'
                            })}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                <ScrollView style={styles.content}>
                    {/* Quick Actions */}
                    <View style={styles.quickActions}>
                        <TouchableOpacity style={styles.quickAction} onPress={() => setIsEditing(!isEditing)}>
                            <View style={styles.quickActionIcon}>
                                <Feather name="edit-2" size={20} color={theme.colors.primary} />
                            </View>
                            <Text style={styles.quickActionLabel}>Editar</Text>
                        </TouchableOpacity>
                    </View>

                    {isEditing ? (
                        <View style={styles.form}>
                            <View style={styles.row}>
                                <View style={[styles.field, { flex: 1 }]}>
                                    <Text style={styles.label}>Peso (kg)</Text>
                                    <TextInput style={styles.input} value={form.weightKg}
                                        onChangeText={v => setForm(p => ({ ...p, weightKg: v }))}
                                        keyboardType="decimal-pad" placeholderTextColor={theme.colors.muted}
                                    />
                                </View>
                                <View style={[styles.field, { flex: 1 }]}>
                                    <Text style={styles.label}>Altura (cm)</Text>
                                    <TextInput style={styles.input} value={form.heightCm}
                                        onChangeText={v => setForm(p => ({ ...p, heightCm: v }))}
                                        keyboardType="decimal-pad" placeholderTextColor={theme.colors.muted}
                                    />
                                </View>
                            </View>
                            <View style={styles.row}>
                                <View style={[styles.field, { flex: 1 }]}>
                                    <Text style={styles.label}>% Gordura</Text>
                                    <TextInput style={styles.input} value={form.bodyFatPercent}
                                        onChangeText={v => setForm(p => ({ ...p, bodyFatPercent: v }))}
                                        keyboardType="decimal-pad" placeholderTextColor={theme.colors.muted}
                                    />
                                </View>
                                <View style={[styles.field, { flex: 1 }]}>
                                    {/* Spacer to keep layout balanced due to removal of muscleMass */}
                                </View>
                            </View>

                            <Text style={styles.sectionLabel}>Circunferências</Text>
                            <View style={styles.row}>
                                <View style={[styles.field, { flex: 1 }]}>
                                    <Text style={styles.label}>Cintura</Text>
                                    <TextInput style={styles.input} value={form.waistCm}
                                        onChangeText={v => setForm(p => ({ ...p, waistCm: v }))}
                                        keyboardType="decimal-pad" placeholderTextColor={theme.colors.muted}
                                    />
                                </View>
                                <View style={[styles.field, { flex: 1 }]}>
                                    <Text style={styles.label}>Peito</Text>
                                    <TextInput style={styles.input} value={form.chestCm}
                                        onChangeText={v => setForm(p => ({ ...p, chestCm: v }))}
                                        keyboardType="decimal-pad" placeholderTextColor={theme.colors.muted}
                                    />
                                </View>
                            </View>
                            <View style={styles.row}>
                                <View style={[styles.field, { flex: 1 }]}>
                                    <Text style={styles.label}>Quadril</Text>
                                    <TextInput style={styles.input} value={form.hipCm}
                                        onChangeText={v => setForm(p => ({ ...p, hipCm: v }))}
                                        keyboardType="decimal-pad" placeholderTextColor={theme.colors.muted}
                                    />
                                </View>
                                <View style={[styles.field, { flex: 1 }]}>
                                    <Text style={styles.label}>Braços</Text>
                                    <TextInput style={styles.input} value={form.armCm}
                                        onChangeText={v => setForm(p => ({ ...p, armCm: v }))}
                                        keyboardType="decimal-pad" placeholderTextColor={theme.colors.muted}
                                    />
                                </View>
                                <View style={[styles.field, { flex: 1 }]}>
                                    <Text style={styles.label}>Coxas</Text>
                                    <TextInput style={styles.input} value={form.thighCm}
                                        onChangeText={v => setForm(p => ({ ...p, thighCm: v }))}
                                        keyboardType="decimal-pad" placeholderTextColor={theme.colors.muted}
                                    />
                                </View>
                            </View>

                            <View style={styles.field}>
                                <Text style={styles.label}>Observações</Text>
                                <TextInput style={[styles.input, styles.textarea]} value={form.notes}
                                    onChangeText={v => setForm(p => ({ ...p, notes: v }))}
                                    multiline numberOfLines={3} placeholderTextColor={theme.colors.muted}
                                />
                            </View>

                            <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={saving}>
                                {saving ? (
                                    <ActivityIndicator size="small" color={theme.colors.primaryForeground} />
                                ) : (
                                    <Text style={styles.saveBtnText}>Salvar</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View style={styles.details}>
                            {/* Main Stats */}
                            <View style={styles.statsGrid}>
                                {assessment.weightKg && (
                                    <View style={styles.statCard}>
                                        <MaterialCommunityIcons name="scale-bathroom" size={20} color={theme.colors.primary} />
                                        <Text style={styles.statValue}>{assessment.weightKg} kg</Text>
                                        <Text style={styles.statLabel}>Peso</Text>
                                    </View>
                                )}
                                {assessment.heightCm && (
                                    <View style={styles.statCard}>
                                        <MaterialCommunityIcons name="human-male-height" size={20} color={theme.colors.success} />
                                        <Text style={styles.statValue}>{assessment.heightCm} cm</Text>
                                        <Text style={styles.statLabel}>Altura</Text>
                                    </View>
                                )}
                                {calcBMI() && (
                                    <View style={styles.statCard}>
                                        <Feather name="activity" size={20} color="#f59e0b" />
                                        <Text style={styles.statValue}>{calcBMI()}</Text>
                                        <Text style={styles.statLabel}>IMC</Text>
                                    </View>
                                )}
                            </View>

                            {/* Body Composition */}
                            {assessment.bodyFatPercent && (
                                <View style={styles.metricsRow}>
                                    <View style={styles.metricItem}>
                                        <Text style={styles.metricValue}>{assessment.bodyFatPercent}%</Text>
                                        <Text style={styles.metricLabel}>Gordura</Text>
                                    </View>
                                </View>
                            )}

                            {/* Notes */}
                            {assessment.notes && (
                                <View style={styles.notesBox}>
                                    <Text style={styles.notesLabel}>Observações</Text>
                                    <Text style={styles.notesText}>{assessment.notes}</Text>
                                </View>
                            )}
                        </View>
                    )}

                    {/* Danger Zone */}
                    <View style={styles.dangerZone}>
                        <TouchableOpacity style={styles.dangerBtn} onPress={handleDelete}>
                            <Feather name="trash-2" size={18} color={theme.colors.danger} />
                            <Text style={[styles.dangerBtnText, { color: theme.colors.danger }]}>
                                Excluir avaliação
                            </Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    modal: { backgroundColor: theme.colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%' },
    header: { flexDirection: 'row', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
    title: { fontSize: 18, fontWeight: '700', color: theme.colors.foreground },
    date: { fontSize: 12, color: theme.colors.muted, marginTop: 2 },
    content: { padding: 16 },
    quickActions: { flexDirection: 'row', justifyContent: 'center', marginBottom: 20 },
    quickAction: { alignItems: 'center' },
    quickActionIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: theme.colors.surfaceMuted, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    quickActionLabel: { fontSize: 11, color: theme.colors.muted },
    form: { gap: 12 },
    row: { flexDirection: 'row', gap: 10 },
    field: { gap: 4 },
    label: { fontSize: 11, fontWeight: '600', color: theme.colors.muted },
    sectionLabel: { fontSize: 12, fontWeight: '600', color: theme.colors.foreground, marginTop: 8 },
    input: { backgroundColor: theme.colors.surfaceMuted, borderRadius: 8, borderWidth: 1, borderColor: theme.colors.border, padding: 10, fontSize: 14, color: theme.colors.foreground },
    textarea: { minHeight: 60, textAlignVertical: 'top' },
    saveBtn: { backgroundColor: theme.colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
    saveBtnText: { fontSize: 14, fontWeight: '700', color: theme.colors.primaryForeground },
    details: { gap: 16 },
    statsGrid: { flexDirection: 'row', gap: 10 },
    statCard: { flex: 1, alignItems: 'center', backgroundColor: theme.colors.surfaceMuted + '60', borderRadius: 12, padding: 12, gap: 4 },
    statValue: { fontSize: 18, fontWeight: 'bold', color: theme.colors.foreground },
    statLabel: { fontSize: 10, color: theme.colors.muted },
    metricsRow: { flexDirection: 'row', gap: 10 },
    metricItem: { flex: 1, backgroundColor: theme.colors.surfaceMuted + '40', borderRadius: 10, padding: 12, alignItems: 'center' },
    metricValue: { fontSize: 16, fontWeight: '600', color: theme.colors.foreground },
    metricLabel: { fontSize: 11, color: theme.colors.muted, marginTop: 2 },
    notesBox: { backgroundColor: theme.colors.surfaceMuted + '60', borderRadius: 10, padding: 12 },
    notesLabel: { fontSize: 11, fontWeight: '600', color: theme.colors.muted, marginBottom: 4 },
    notesText: { fontSize: 13, color: theme.colors.foreground, lineHeight: 18 },
    dangerZone: { marginTop: 24, paddingTop: 16, borderTopWidth: 1, borderTopColor: theme.colors.border },
    dangerBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
    dangerBtnText: { fontSize: 14, fontWeight: '500' },
});

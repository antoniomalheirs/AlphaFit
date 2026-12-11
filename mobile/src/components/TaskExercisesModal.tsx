import React, { useState, useEffect, useCallback } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, TextInput, Alert
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import DraggableFlatList, { ScaleDecorator, RenderItemParams } from 'react-native-draggable-flatlist';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';
import ExerciseVideoModal, { type ExerciseVideoModalData } from './ExerciseVideoModal';
import {
    ExerciseTypeSelector,
    DropSetConfigForm,
    PyramidConfigForm,
    SupersetConfigForm,
} from './exercise-types';
import {
    type ExerciseType,
    type ExerciseTypeConfig,
    type DropSetConfig,
    type PyramidConfig,
    type SupersetConfig,
    normalizeExerciseType,
    getExerciseTypeChipMeta,
    createDefaultDropSetConfig,
    createDefaultPyramidConfig,
    createDefaultSupersetConfig,
} from '../lib/exerciseTypes';

type TaskExercise = {
    id: number;
    customName?: string;
    sets: number;
    repsMin: number;
    repsMax: number;
    restSeconds?: number;
    tempo?: string;
    order: number;
    loadSuggestion?: string;
    exerciseTemplateId?: number;
    exerciseType?: string;
    exerciseTypeConfig?: ExerciseTypeConfig;
    template?: {
        id: number;
        name: string;
        videoUrl?: string;
        primaryMuscle?: string;
    };
};

type ExerciseTemplate = {
    id: number;
    name: string;
    videoUrl?: string;
    primaryMuscle?: string;
    exerciseType?: string;
};

type Props = {
    visible: boolean;
    taskId: number | null;
    taskTitle: string;
    readOnly?: boolean;
    onClose: () => void;
    onUpdated?: () => void;
};

type EditingExercise = {
    id?: number;
    customName: string;
    sets: number;
    repsMin: number;
    repsMax: number;
    restSeconds: number;
    tempo: string;
    loadSuggestion: string;
    templateId?: number;
    exerciseType: ExerciseType;
    exerciseTypeConfig: ExerciseTypeConfig;
};

const MUSCLE_COLORS: Record<string, string> = {
    COSTAS: '#3b82f6',
    PEITO: '#ef4444',
    PERNAS: '#22c55e',
    OMBRO: '#f59e0b',
    BRACOS: '#8b5cf6',
    CORE: '#06b6d4',
    CARDIO: '#ec4899',
    CORPO_TODO: '#6366f1',
    GERAL: '#64748b',
};

export default function TaskExercisesModal({ visible, taskId, taskTitle, readOnly = false, onClose, onUpdated }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [exercises, setExercises] = useState<TaskExercise[]>([]);
    const [templates, setTemplates] = useState<ExerciseTemplate[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [showTemplates, setShowTemplates] = useState(false);
    const [editingExercise, setEditingExercise] = useState<EditingExercise | null>(null);
    const [videoModal, setVideoModal] = useState<ExerciseVideoModalData | null>(null);

    useEffect(() => {
        if (visible && taskId) {
            fetchExercises();
            if (!readOnly) fetchTemplates();
        }
    }, [visible, taskId, readOnly]);

    const fetchExercises = async () => {
        if (!taskId) return;
        setLoading(true);
        try {
            const res = await api.get(`/client-tasks/${taskId}/exercises`);
            const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setExercises(data.sort((a: TaskExercise, b: TaskExercise) => a.order - b.order));
        } catch (e: any) {
            const isNetworkError = !e.response || e.message === 'Network Error';
            if (!isNetworkError) {
            }
        } finally {
            setLoading(false);
        }
    };

    const fetchTemplates = async () => {
        try {
            const res = await api.get('/exercise-templates');
            const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setTemplates(data);
        } catch (e) {
        }
    };

    const openAddManual = () => {
        setEditingExercise({
            customName: '',
            sets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 60,
            tempo: '',
            loadSuggestion: '',
            exerciseType: 'NORMAL',
            exerciseTypeConfig: null,
        });
        setShowForm(true);
    };

    const selectTemplate = (tpl: ExerciseTemplate) => {
        setEditingExercise({
            customName: tpl.name,
            sets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 60,
            tempo: '',
            loadSuggestion: '',
            templateId: tpl.id,
            exerciseType: normalizeExerciseType(tpl.exerciseType),
            exerciseTypeConfig: null,
        });
        setShowTemplates(false);
        setShowForm(true);
    };

    const openEdit = (ex: TaskExercise) => {
        setEditingExercise({
            id: ex.id,
            customName: ex.customName || ex.template?.name || '',
            sets: ex.sets,
            repsMin: ex.repsMin,
            repsMax: ex.repsMax,
            restSeconds: ex.restSeconds || 60,
            tempo: ex.tempo || '',
            loadSuggestion: ex.loadSuggestion || '',
            templateId: ex.exerciseTemplateId,
            exerciseType: normalizeExerciseType(ex.exerciseType),
            exerciseTypeConfig: ex.exerciseTypeConfig || null,
        });
        setShowForm(true);
    };

    const handleSave = async () => {
        if (!editingExercise || !taskId) return;
        if (!editingExercise.customName.trim()) {
            Alert.alert('Erro', 'Informe o nome do exercício');
            return;
        }

        setSaving(true);
        try {
            const payload = {
                customName: editingExercise.customName.trim(),
                sets: editingExercise.sets || 3,
                repsMin: editingExercise.repsMin || 8,
                repsMax: editingExercise.repsMax || 12,
                restSeconds: editingExercise.restSeconds || 60,
                tempo: editingExercise.tempo || undefined,
                loadSuggestion: editingExercise.loadSuggestion || undefined,
                exerciseTemplateId: editingExercise.templateId || undefined,
                exerciseType: editingExercise.exerciseType || 'NORMAL',
                exerciseTypeConfig: editingExercise.exerciseTypeConfig || null,
            };

            if (editingExercise.id) {
                await api.put(`/client-tasks/${taskId}/exercises/${editingExercise.id}`, payload);
            } else {
                await api.post(`/client-tasks/${taskId}/exercises`, payload);
            }

            setShowForm(false);
            setEditingExercise(null);
            fetchExercises();
            onUpdated?.();
        } catch (e: any) {
            Alert.alert('Erro', e.response?.data?.message || 'Erro ao salvar');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = (ex: TaskExercise) => {
        Alert.alert('Excluir', `Remover "${ex.customName || ex.template?.name}"?`, [
            { text: 'Cancelar', style: 'cancel' },
            {
                text: 'Excluir', style: 'destructive',
                onPress: async () => {
                    try {
                        await api.delete(`/client-tasks/${taskId}/exercises/${ex.id}`);
                        fetchExercises();
                        onUpdated?.();
                    } catch (e) {
                        Alert.alert('Erro', 'Falha ao excluir');
                    }
                },
            },
        ]);
    };

    const getMuscleColor = (muscle?: string) => MUSCLE_COLORS[muscle || 'GERAL'] || MUSCLE_COLORS.GERAL;

    const handleReorder = async (data: TaskExercise[]) => {
        setExercises(data);
        // Persist new order to API
        try {
            const orderedIds = data.map((ex, idx) => ({ id: ex.id, order: idx + 1 }));
            await api.put(`/client-tasks/${taskId}/exercises/reorder`, { exercises: orderedIds });
            onUpdated?.();
        } catch (e) {
            // Optionally refetch to restore original order
        }
    };

    const renderExerciseItem = useCallback(({ item: ex, drag, isActive, getIndex }: RenderItemParams<TaskExercise>) => {
        const typeMeta = getExerciseTypeChipMeta(ex.exerciseType);
        const index = getIndex() ?? 0;
        return (
            <ScaleDecorator>
                <View style={[styles.card, isActive && styles.cardDragging]}>
                    {!readOnly && (
                        <TouchableOpacity onLongPress={drag} style={styles.dragHandle}>
                            <Feather name="menu" size={18} color={theme.colors.muted} />
                        </TouchableOpacity>
                    )}
                    <View style={styles.orderBadge}><Text style={styles.orderText}>{index + 1}</Text></View>
                    <View style={styles.cardInfo}>
                        <View style={styles.cardTitleRow}>
                            <Text style={styles.cardName}>{ex.customName || ex.template?.name}</Text>
                            {typeMeta.type !== 'NORMAL' && (
                                <View style={[styles.typeBadge, { backgroundColor: typeMeta.color + '20' }]}>
                                    <Text style={styles.typeBadgeEmoji}>{typeMeta.emoji}</Text>
                                    <Text style={[styles.typeBadgeText, { color: typeMeta.color }]}>{typeMeta.label}</Text>
                                </View>
                            )}
                        </View>
                        <View style={styles.chips}>
                            {typeMeta.type === 'NORMAL' && (
                                <View style={styles.chip}><Text style={styles.chipText}>{ex.sets}x {ex.repsMin}-{ex.repsMax}</Text></View>
                            )}
                            {ex.restSeconds && <View style={styles.chip}><Text style={styles.chipText}>{ex.restSeconds}s</Text></View>}
                            {ex.loadSuggestion && <View style={styles.chip}><Text style={styles.chipText}>{ex.loadSuggestion}</Text></View>}
                        </View>
                    </View>
                    {ex.template?.videoUrl && (
                        <TouchableOpacity
                            style={styles.cardAction}
                            onPress={() => setVideoModal({
                                title: ex.customName || ex.template?.name || 'Vídeo do exercício',
                                videoUrl: ex.template!.videoUrl!,
                            })}
                            accessibilityRole="button"
                            accessibilityLabel="Ver vídeo do exercício"
                        >
                            <Feather name="video" size={16} color={theme.colors.success} />
                        </TouchableOpacity>
                    )}
                    {!readOnly && (
                        <>
                            <TouchableOpacity style={styles.cardAction} onPress={() => openEdit(ex)} accessibilityRole="button" accessibilityLabel="Editar exercício"><Feather name="edit-2" size={16} color={theme.colors.primary} /></TouchableOpacity>
                            <TouchableOpacity style={styles.cardAction} onPress={() => handleDelete(ex)} accessibilityRole="button" accessibilityLabel="Excluir exercício"><Feather name="trash-2" size={16} color={theme.colors.danger} /></TouchableOpacity>
                        </>
                    )}
                </View>
            </ScaleDecorator>
        );
    }, [theme, exercises]);

    const renderContent = () => {
        if (showTemplates) {
            return (
                <View style={{ flex: 1 }}>
                    <View style={styles.sheetHeader}>
                        <TouchableOpacity onPress={() => setShowTemplates(false)} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Voltar">
                            <Feather name="arrow-left" size={24} color={theme.colors.foreground} />
                        </TouchableOpacity>
                        <Text style={styles.sheetTitle}>Biblioteca</Text>
                        <View style={{ width: 24 }} />
                    </View>
                    <ScrollView style={styles.sheetList}>
                        {templates.map(t => (
                            <TouchableOpacity key={t.id} style={styles.templateItem} onPress={() => selectTemplate(t)}>
                                <View style={[styles.templateIcon, { backgroundColor: getMuscleColor(t.primaryMuscle) + '20' }]}>
                                    <MaterialCommunityIcons name="dumbbell" size={20} color={getMuscleColor(t.primaryMuscle)} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.templateName}>{t.name}</Text>
                                    {t.primaryMuscle && <Text style={[styles.templateMuscle, { color: getMuscleColor(t.primaryMuscle) }]}>{t.primaryMuscle}</Text>}
                                </View>
                                <Feather name="plus" size={20} color={theme.colors.primary} />
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            );
        }

        if (showForm) {
            return (
                <View style={{ flex: 1 }}>
                    <View style={styles.sheetHeader}>
                        <TouchableOpacity onPress={() => { setShowForm(false); setEditingExercise(null); }} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Voltar">
                            <Feather name="arrow-left" size={24} color={theme.colors.foreground} />
                        </TouchableOpacity>
                        <Text style={styles.sheetTitle}>{editingExercise?.id ? 'Editar' : 'Novo'} Exercício</Text>
                        <View style={{ width: 24 }} />
                    </View>
                    <ScrollView style={styles.formContent}>
                        <Text style={styles.label}>Nome</Text>
                        <TextInput style={styles.input} value={editingExercise?.customName} onChangeText={t => setEditingExercise(p => p ? { ...p, customName: t } : null)} placeholder="Supino reto" placeholderTextColor={theme.colors.muted} />

                        {/* Exercise Type Selector */}
                        <View style={{ marginTop: 16 }}>
                            <ExerciseTypeSelector
                                value={editingExercise?.exerciseType || 'NORMAL'}
                                onChange={(type) => {
                                    if (!editingExercise) return;
                                    let config: ExerciseTypeConfig = null;
                                    if (type === 'DROP_SET') config = createDefaultDropSetConfig();
                                    else if (type === 'PYRAMID') config = createDefaultPyramidConfig();
                                    else if (type === 'SUPERSET') config = createDefaultSupersetConfig();
                                    setEditingExercise({ ...editingExercise, exerciseType: type, exerciseTypeConfig: config });
                                }}
                            />
                        </View>

                        {/* Conditional Config Forms */}
                        {editingExercise?.exerciseType === 'DROP_SET' && (
                            <View style={{ marginTop: 16 }}>
                                <DropSetConfigForm
                                    config={editingExercise.exerciseTypeConfig as DropSetConfig | null}
                                    onChange={(config) => setEditingExercise(p => p ? { ...p, exerciseTypeConfig: config } : null)}
                                />
                            </View>
                        )}

                        {editingExercise?.exerciseType === 'PYRAMID' && (
                            <View style={{ marginTop: 16 }}>
                                <PyramidConfigForm
                                    config={editingExercise.exerciseTypeConfig as PyramidConfig | null}
                                    onChange={(config) => setEditingExercise(p => p ? { ...p, exerciseTypeConfig: config } : null)}
                                />
                            </View>
                        )}

                        {editingExercise?.exerciseType === 'SUPERSET' && (
                            <View style={{ marginTop: 16 }}>
                                <SupersetConfigForm
                                    config={editingExercise.exerciseTypeConfig as SupersetConfig | null}
                                    onChange={(config) => setEditingExercise(p => p ? { ...p, exerciseTypeConfig: config } : null)}
                                    templates={templates}
                                    exerciseAName={editingExercise?.customName}
                                />
                            </View>
                        )}

                        {/* Only show sets/reps for NORMAL type */}
                        {(!editingExercise?.exerciseType || editingExercise?.exerciseType === 'NORMAL') && (
                            <View style={styles.row}>
                                <View style={{ flex: 1 }}><Text style={styles.label}>Séries</Text><TextInput style={styles.input} keyboardType="number-pad" value={String(editingExercise?.sets || '')} onChangeText={t => setEditingExercise(p => p ? { ...p, sets: parseInt(t) || 0 } : null)} /></View>
                                <View style={{ flex: 1 }}><Text style={styles.label}>Rep mín</Text><TextInput style={styles.input} keyboardType="number-pad" value={String(editingExercise?.repsMin || '')} onChangeText={t => setEditingExercise(p => p ? { ...p, repsMin: parseInt(t) || 0 } : null)} /></View>
                                <View style={{ flex: 1 }}><Text style={styles.label}>Rep máx</Text><TextInput style={styles.input} keyboardType="number-pad" value={String(editingExercise?.repsMax || '')} onChangeText={t => setEditingExercise(p => p ? { ...p, repsMax: parseInt(t) || 0 } : null)} /></View>
                            </View>
                        )}

                        <View style={styles.row}>
                            <View style={{ flex: 1 }}><Text style={styles.label}>Descanso (s)</Text><TextInput style={styles.input} keyboardType="number-pad" value={String(editingExercise?.restSeconds || '')} onChangeText={t => setEditingExercise(p => p ? { ...p, restSeconds: parseInt(t) || 0 } : null)} /></View>
                            <View style={{ flex: 1 }}><Text style={styles.label}>Carga</Text><TextInput style={styles.input} value={editingExercise?.loadSuggestion} onChangeText={t => setEditingExercise(p => p ? { ...p, loadSuggestion: t } : null)} placeholder="20kg" placeholderTextColor={theme.colors.muted} /></View>
                        </View>

                        {/* Tempo Field */}
                        <View style={{ marginTop: 12 }}>
                            <Text style={styles.label}>Tempo (Cadência)</Text>
                            <TextInput
                                style={styles.input}
                                value={editingExercise?.tempo}
                                onChangeText={t => setEditingExercise(p => p ? { ...p, tempo: t } : null)}
                                placeholder="3-0-1-0 (excêntrico-pausa-concêntrico-pausa)"
                                placeholderTextColor={theme.colors.muted}
                            />
                        </View>
                    </ScrollView>
                    <TouchableOpacity style={[styles.saveBtn, saving && { opacity: 0.6 }]} onPress={handleSave} disabled={saving}>
                        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Salvar</Text>}
                    </TouchableOpacity>
                </View>
            );
        }

        // Default List View
        return (
            <View style={{ flex: 1 }}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity onPress={onClose} style={styles.backBtn} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="arrow-left" size={24} color={theme.colors.foreground} />
                    </TouchableOpacity>
                    <View style={styles.headerInfo}>
                        <Text style={styles.headerTitle}>{taskTitle}</Text>
                        <Text style={styles.headerSubtitle}>{exercises.length} exercícios</Text>
                    </View>
                </View>

                {/* Actions */}
                {!readOnly && (
                    <View style={styles.actions}>
                        <TouchableOpacity style={styles.actionBtn} onPress={openAddManual}>
                            <Feather name="plus" size={16} color={theme.colors.primary} />
                            <Text style={styles.actionBtnText}>Manual</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.actionBtn} onPress={() => setShowTemplates(true)}>
                            <MaterialCommunityIcons name="bookshelf" size={16} color={theme.colors.primary} />
                            <Text style={styles.actionBtnText}>Biblioteca</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* List */}
                {loading ? (
                    <View style={styles.center}><ActivityIndicator size="large" color={theme.colors.primary} /></View>
                ) : exercises.length === 0 ? (
                    <View style={styles.center}>
                        <MaterialCommunityIcons name="dumbbell" size={48} color={theme.colors.muted} />
                        <Text style={styles.emptyTitle}>Nenhum exercício</Text>
                        <Text style={styles.emptySubtitle}>{readOnly ? 'Ainda não há exercícios neste treino.' : 'Adicione usando os botões acima'}</Text>
                    </View>
                ) : (
                    <View style={{ flex: 1 }}>
                        <DraggableFlatList
                            data={exercises}
                            onDragEnd={({ data }) => handleReorder(data)}
                            keyExtractor={(item) => String(item.id)}
                            renderItem={renderExerciseItem}
                            contentContainerStyle={styles.listContent}
                        />
                    </View>
                )}
            </View>
        );
    };

    return (
        <DismissableModal visible={visible} onClose={onClose} contentStyle={styles.container}>
            {renderContent()}
            <ExerciseVideoModal
                videoModal={videoModal}
                onClose={() => setVideoModal(null)}
            />
        </DismissableModal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    header: { flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: 50, borderBottomWidth: 1, borderBottomColor: theme.colors.border, backgroundColor: theme.colors.surface },
    backBtn: { marginRight: 16 },
    headerInfo: { flex: 1 },
    headerTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.foreground },
    headerSubtitle: { fontSize: 12, color: theme.colors.muted, marginTop: 2 },
    actions: { flexDirection: 'row', padding: 16, gap: 12 },
    actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: theme.colors.primary + '15', borderRadius: 10, borderWidth: 1, borderColor: theme.colors.primary + '30' },
    actionBtnText: { fontSize: 13, fontWeight: '600', color: theme.colors.primary },
    center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
    emptyTitle: { fontSize: 18, fontWeight: '600', color: theme.colors.foreground, marginTop: 16 },
    emptySubtitle: { fontSize: 14, color: theme.colors.muted, marginTop: 4 },
    list: { flex: 1 },
    listContent: { padding: 16, gap: 12 },
    card: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.surface, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, padding: 14, gap: 12 },
    orderBadge: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.colors.primary + '20', alignItems: 'center', justifyContent: 'center' },
    orderText: { fontSize: 12, fontWeight: '700', color: theme.colors.primary },
    cardInfo: { flex: 1 },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
    cardName: { fontSize: 14, fontWeight: '600', color: theme.colors.foreground },
    typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
    typeBadgeEmoji: { fontSize: 10 },
    typeBadgeText: { fontSize: 10, fontWeight: '600' },
    chips: { flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' },
    chip: { backgroundColor: theme.colors.surfaceMuted, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 99 },
    chipText: { fontSize: 11, color: theme.colors.muted },
    cardAction: { padding: 8, borderRadius: 8, backgroundColor: theme.colors.surfaceMuted },
    sheet: {
        backgroundColor: theme.colors.surface,
        maxHeight: '85%'
    },
    sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
    sheetTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.foreground },
    sheetList: { padding: 16 },
    templateItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 12, backgroundColor: theme.colors.surfaceMuted, marginBottom: 8, gap: 12 },
    templateIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    templateName: { fontSize: 14, fontWeight: '600', color: theme.colors.foreground },
    templateMuscle: { fontSize: 11, marginTop: 2 },
    formContent: { padding: 20 },
    label: { fontSize: 12, color: theme.colors.muted, marginBottom: 6, marginTop: 12 },
    input: { backgroundColor: theme.colors.surfaceMuted, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, color: theme.colors.foreground, borderWidth: 1, borderColor: theme.colors.border },
    row: { flexDirection: 'row', gap: 12 },
    saveBtn: { backgroundColor: theme.colors.primary, margin: 20, paddingVertical: 16, borderRadius: 14, alignItems: 'center' },
    saveBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
    dragHandle: { padding: 8, marginRight: 4 },
    cardDragging: { opacity: 0.9, transform: [{ scale: 1.02 }], shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 5 },
});

import React, { useEffect, useMemo, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, RefreshControl, TextInput, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader, HeaderActionButton, LoadingScreenState, InlineErrorBanner } from '../components/ui';
import ExerciseFormModal from '../components/ExerciseFormModal';
import ExerciseStatsCard from '../components/ExerciseStatsCard';
import ExerciseVideoModal, { type ExerciseVideoModalData } from '../components/ExerciseVideoModal';
import { extractApiList } from '../lib/apiResponse';

const EXERCISE_PAGE_SIZE = 100;

type ExerciseTemplate = {
    id: number;
    name: string;
    description?: string;
    primaryMuscle: string;
    secondaryMuscles?: string[] | string;
    videoUrl?: string;
    imageUrl?: string;
    tips?: string;
    isPublic: boolean;
};

const MUSCLE_GROUPS = [
    { key: 'CHEST', label: 'Peito', emoji: '💪', color: '#ef4444', bgColor: '#ef444420' },
    { key: 'BACK', label: 'Costas', emoji: '🔙', color: '#8b5cf6', bgColor: '#8b5cf620' },
    { key: 'SHOULDERS', label: 'Ombros', emoji: '🤷', color: '#f97316', bgColor: '#f9731620' },
    { key: 'BICEPS', label: 'Bíceps', emoji: '💪', color: '#06b6d4', bgColor: '#06b6d420' },
    { key: 'TRICEPS', label: 'Tríceps', emoji: '💪', color: '#10b981', bgColor: '#10b98120' },
    { key: 'LEGS', label: 'Pernas', emoji: '🦵', color: '#22c55e', bgColor: '#22c55e20' },
    { key: 'CORE', label: 'Core', emoji: '🧘', color: '#eab308', bgColor: '#eab30820' },
    { key: 'GLUTES', label: 'Glúteos', emoji: '🍑', color: '#ec4899', bgColor: '#ec489920' },
    { key: 'CALVES', label: 'Panturrilha', emoji: '🦶', color: '#14b8a6', bgColor: '#14b8a620' },
    { key: 'FOREARMS', label: 'Antebraço', emoji: '💪', color: '#64748b', bgColor: '#64748b20' },
];

function getMuscleMeta(muscle?: string) {
    return MUSCLE_GROUPS.find(m => m.key === muscle) ||
        { key: 'OTHER', label: muscle || 'Outro', emoji: '💪', color: '#64748b', bgColor: '#64748b20' };
}

function normalizeSecondary(raw?: string[] | string): string[] {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    return String(raw).split(',').map(s => s.trim()).filter(Boolean);
}

export default function ExercisesScreen() {
    const { theme } = useTheme();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const [exercises, setExercises] = useState<ExerciseTemplate[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMoreExercises, setHasMoreExercises] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);
    const [query, setQuery] = useState('');
    const [muscleFilter, setMuscleFilter] = useState<string>('ALL');
    const [accessFilter, setAccessFilter] = useState<'ALL' | 'PUBLIC' | 'PRIVATE'>('ALL');

    // Form modal state
    const [showFormModal, setShowFormModal] = useState(false);
    const [editingExercise, setEditingExercise] = useState<ExerciseTemplate | null>(null);
    const [videoModal, setVideoModal] = useState<ExerciseVideoModalData | null>(null);

    useEffect(() => {
        fetchExercises();
    }, []);

    const fetchExercises = async (reset = true) => {
        if (!reset && loadingMore) return;
        const showInitialLoading = reset && exercises.length === 0;
        if (showInitialLoading) setLoading(true);
        if (reset) setLoadError(null);
        else setLoadingMore(true);

        try {
            const skip = reset ? 0 : exercises.length;
            const res = await api.get(`/exercise-templates?limit=${EXERCISE_PAGE_SIZE}&skip=${skip}`);
            const data = extractApiList<ExerciseTemplate>(res.data);
            setExercises((current) => reset ? data : [...current, ...data]);
            setHasMoreExercises(data.length === EXERCISE_PAGE_SIZE);
        } catch {
            setLoadError('Não foi possível carregar os exercícios. Verifique a conexão e tente novamente.');
        } finally {
            if (showInitialLoading) setLoading(false);
            setLoadingMore(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchExercises();
    };

    // Open modal for creating new exercise
    const handleAddExercise = () => {
        setEditingExercise(null);
        setShowFormModal(true);
    };

    // Open modal for editing exercise
    const handleEditExercise = (ex: ExerciseTemplate) => {
        setEditingExercise(ex);
        setShowFormModal(true);
    };

    // Delete exercise with confirmation
    const handleDeleteExercise = (ex: ExerciseTemplate) => {
        Alert.alert(
            'Excluir exercício',
            `Deseja excluir "${ex.name}"?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Excluir',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await api.delete(`/exercise-templates/${ex.id}`);
                            fetchExercises();
                        } catch (error) {
                            Alert.alert('Erro', 'Falha ao excluir exercício');
                        }
                    }
                }
            ]
        );
    };

    // Filtered exercises
    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();

        // Map Frontend Keys (English) -> Backend Enums (Portuguese)
        const MUSCLE_MAP: Record<string, string> = {
            'CHEST': 'PEITO',
            'BACK': 'COSTAS',
            'SHOULDERS': 'OMBRO',
            'BICEPS': 'BRACOS',
            'TRICEPS': 'BRACOS',
            'LEGS': 'PERNAS',
            'CORE': 'CORE',
            'GLUTES': 'GLUTEOS',
            'CALVES': 'PERNAS',
            'FOREARMS': 'BRACOS',
            'OTHER': 'OUTRO'
        };

        return exercises.filter(ex => {
            // Muscle filter
            if (muscleFilter !== 'ALL') {
                const targetMuscle = MUSCLE_MAP[muscleFilter] || muscleFilter;
                const secondary = normalizeSecondary(ex.secondaryMuscles);

                // Check if primary matches OR if secondary list includes the target
                // Note: secondary list from DB is already in Portuguese (e.g. ['OMBRO', 'TRICEPS'])
                if (ex.primaryMuscle !== targetMuscle && !secondary.includes(targetMuscle)) return false;
            }
            // Access filter
            if (accessFilter === 'PUBLIC' && !ex.isPublic) return false;
            if (accessFilter === 'PRIVATE' && ex.isPublic) return false;
            // Text search
            if (!q) return true;
            const text = `${ex.name} ${ex.description || ''} ${ex.tips || ''}`.toLowerCase();
            return text.includes(q);
        });
    }, [exercises, query, muscleFilter, accessFilter]);

    // Stats
    const stats = useMemo(() => ({
        total: exercises.length,
        public: exercises.filter(e => e.isPublic).length,
        private: exercises.filter(e => !e.isPublic).length,
    }), [exercises]);

    if (loading) {
        return <LoadingScreenState message="Carregando exercícios..." />;
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Biblioteca"
                title="Exercícios"
                rightAction={
                    <HeaderActionButton
                        icon="plus"
                        onPress={handleAddExercise}
                        accessibilityLabel="Adicionar exercício"
                    />
                }
            />

            <ScrollView
                contentContainerStyle={getScrollContentStyle(true)}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={theme.colors.primary}
                    />
                }
            >
                {loadError && (
                    <InlineErrorBanner message={loadError} onRetry={() => fetchExercises(true)} />
                )}

                {/* STATS */}
                <ExerciseStatsCard exercises={exercises} />

                {/* SEARCH */}
                <View style={styles.searchContainer}>
                    <Feather name="search" size={18} color={theme.colors.muted} style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Buscar exercício..."
                        placeholderTextColor={theme.colors.muted}
                        value={query}
                        onChangeText={setQuery}
                    />
                </View>

                {/* ACCESS FILTER */}
                <View style={styles.accessFilter}>
                    {(['ALL', 'PUBLIC', 'PRIVATE'] as const).map(opt => (
                        <TouchableOpacity
                            key={opt}
                            style={[styles.accessPill, accessFilter === opt && styles.accessPillActive]}
                            onPress={() => setAccessFilter(opt)}
                        >
                            <Text style={[styles.accessPillText, accessFilter === opt && styles.accessPillTextActive]}>
                                {opt === 'ALL' ? 'Todos' : opt === 'PUBLIC' ? 'Públicos' : 'Privados'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                    <Text style={styles.countText}>{filtered.length} de {stats.total}{hasMoreExercises ? '+' : ''}</Text>
                </View>

                {/* MUSCLE FILTER */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.muscleFilter}>
                    <TouchableOpacity
                        style={[styles.musclePill, muscleFilter === 'ALL' && styles.musclePillActive]}
                        onPress={() => setMuscleFilter('ALL')}
                    >
                        <Text style={[styles.musclePillText, muscleFilter === 'ALL' && styles.musclePillTextActive]}>
                            Todos
                        </Text>
                    </TouchableOpacity>
                    {MUSCLE_GROUPS.map(mg => (
                        <TouchableOpacity
                            key={mg.key}
                            style={[
                                styles.musclePill,
                                muscleFilter === mg.key && { backgroundColor: mg.bgColor, borderColor: mg.color }
                            ]}
                            onPress={() => setMuscleFilter(mg.key)}
                        >
                            <Text style={[
                                styles.musclePillText,
                                muscleFilter === mg.key && { color: mg.color }
                            ]}>
                                {mg.emoji} {mg.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                {/* EXERCISES LIST */}
                {filtered.length === 0 ? (
                    <View style={styles.emptyState}>
                        <MaterialCommunityIcons name="dumbbell" size={48} color={theme.colors.muted} />
                        <Text style={styles.emptyTitle}>Nenhum exercício encontrado</Text>
                        <Text style={styles.emptySubtitle}>Ajuste os filtros ou crie um novo</Text>
                    </View>
                ) : (
                    <View style={styles.exercisesList}>
                        {filtered.map(ex => {
                            const meta = getMuscleMeta(ex.primaryMuscle);
                            const secondary = normalizeSecondary(ex.secondaryMuscles);

                            return (
                                <TouchableOpacity key={ex.id} style={styles.exerciseCard} activeOpacity={0.7}>
                                    {/* Header */}
                                    <View style={styles.exerciseHeader}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.exerciseName} numberOfLines={1}>{ex.name}</Text>
                                            {ex.description && (
                                                <Text style={styles.exerciseDesc} numberOfLines={2}>
                                                    {ex.description}
                                                </Text>
                                            )}
                                        </View>
                                        <View style={[styles.muscleBadge, { backgroundColor: meta.bgColor }]}>
                                            <Text style={[styles.muscleBadgeText, { color: meta.color }]}>
                                                {meta.emoji} {meta.label}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Secondary muscles */}
                                    {secondary.length > 0 && (
                                        <View style={styles.secondaryRow}>
                                            {secondary.slice(0, 3).map(m => {
                                                const secMeta = getMuscleMeta(m);
                                                return (
                                                    <View key={m} style={styles.secondaryBadge}>
                                                        <Text style={styles.secondaryBadgeText}>{secMeta.label}</Text>
                                                    </View>
                                                );
                                            })}
                                        </View>
                                    )}

                                    {/* Tips */}
                                    {ex.tips && (
                                        <Text style={styles.tips} numberOfLines={2}>{ex.tips}</Text>
                                    )}

                                    {/* Footer */}
                                    <View style={styles.exerciseFooter}>
                                        {ex.videoUrl ? (
                                            <TouchableOpacity
                                                style={styles.videoLink}
                                                onPress={() => ex.videoUrl && setVideoModal({ title: ex.name, videoUrl: ex.videoUrl })}
                                            >
                                                <Feather name="video" size={12} color={theme.colors.success} />
                                                <Text style={styles.videoLinkText}>Ver vídeo</Text>
                                            </TouchableOpacity>
                                        ) : (
                                            <Text style={styles.noVideo}>Sem vídeo</Text>
                                        )}
                                        <View style={styles.accessBadge}>
                                            <Feather
                                                name={ex.isPublic ? "globe" : "lock"}
                                                size={12}
                                                color={ex.isPublic ? theme.colors.success : '#f59e0b'}
                                            />
                                            <Text style={[
                                                styles.accessBadgeText,
                                                { color: ex.isPublic ? theme.colors.success : '#f59e0b' }
                                            ]}>
                                                {ex.isPublic ? 'Público' : 'Privado'}
                                            </Text>
                                        </View>
                                    </View>

                                    {/* Actions */}
                                    <View style={styles.actions}>
                                        <TouchableOpacity style={styles.actionBtn} onPress={() => handleEditExercise(ex)}>
                                            <Feather name="edit-2" size={14} color={theme.colors.muted} />
                                            <Text style={styles.actionBtnText}>Editar</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity style={[styles.actionBtn, styles.actionBtnDanger]} onPress={() => handleDeleteExercise(ex)}>
                                            <Feather name="trash-2" size={14} color={theme.colors.danger} />
                                            <Text style={[styles.actionBtnText, { color: theme.colors.danger }]}>Excluir</Text>
                                        </TouchableOpacity>
                                    </View>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}

                {hasMoreExercises && (
                    <TouchableOpacity
                        style={styles.loadMoreButton}
                        onPress={() => fetchExercises(false)}
                        disabled={loadingMore}
                        accessibilityRole="button"
                        accessibilityLabel="Carregar mais exercícios"
                    >
                        {loadingMore ? (
                            <ActivityIndicator size="small" color={theme.colors.primary} />
                        ) : (
                            <Text style={styles.loadMoreText}>Carregar mais exercícios</Text>
                        )}
                    </TouchableOpacity>
                )}
            </ScrollView>

            {/* Exercise Form Modal */}
            <ExerciseFormModal
                visible={showFormModal}
                exercise={editingExercise ? {
                    id: editingExercise.id,
                    name: editingExercise.name,
                    description: editingExercise.description || '',
                    videoUrl: editingExercise.videoUrl || '',
                    tips: editingExercise.tips || '',
                    primaryMuscle: editingExercise.primaryMuscle,
                    secondaryMuscles: normalizeSecondary(editingExercise.secondaryMuscles),
                    isPublic: editingExercise.isPublic,
                } : null}
                onClose={() => {
                    setShowFormModal(false);
                    setEditingExercise(null);
                }}
                onSaved={() => {
                    fetchExercises();
                    setEditingExercise(null);
                }}
            />

            {/* Exercise Video Modal */}
            <ExerciseVideoModal
                videoModal={videoModal}
                onClose={() => setVideoModal(null)}
            />
        </SafeAreaView>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: theme.spacing.l,
        paddingVertical: theme.spacing.m,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    eyebrow: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.primary,
        letterSpacing: 1,
        marginBottom: 4,
    },
    title: {
        ...theme.typography.h1,
        color: theme.colors.foreground,
    },
    addButton: {
        width: 44,
        height: 44,
        borderRadius: 12,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        padding: theme.spacing.m,
        paddingBottom: 100,
    },
    errorNotice: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.danger,
        backgroundColor: theme.colors.danger + '12',
    },
    errorNoticeText: {
        flex: 1,
        fontSize: 13,
        color: theme.colors.foreground,
    },
    loadMoreButton: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 44,
        marginTop: theme.spacing.m,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    loadMoreText: {
        color: theme.colors.primary,
        fontSize: 14,
        fontWeight: '600',
    },
    statsRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: theme.spacing.m,
    },
    statCard: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        padding: 12,
    },
    statValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    statLabel: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 12,
        marginBottom: theme.spacing.m,
    },
    searchIcon: {
        marginRight: 8,
    },
    searchInput: {
        flex: 1,
        height: 44,
        fontSize: 14,
        color: theme.colors.foreground,
    },
    accessFilter: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: theme.spacing.s,
    },
    accessPill: {
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: theme.borderRadius.lg,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    accessPillActive: {
        backgroundColor: theme.colors.primary,
        borderColor: theme.colors.primary,
    },
    accessPillText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
    accessPillTextActive: {
        color: theme.colors.primaryForeground,
    },
    countText: {
        fontSize: 11,
        color: theme.colors.muted,
        marginLeft: 'auto',
    },
    muscleFilter: {
        marginBottom: theme.spacing.m,
    },
    musclePill: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 99,
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginRight: 8,
    },
    musclePillActive: {
        backgroundColor: theme.colors.primary + '15',
        borderColor: theme.colors.primary,
    },
    musclePillText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
    musclePillTextActive: {
        color: theme.colors.primary,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 60,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginTop: 16,
    },
    emptySubtitle: {
        fontSize: 13,
        color: theme.colors.muted,
        marginTop: 4,
    },
    exercisesList: {
        gap: 12,
    },
    exerciseCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
    },
    exerciseHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 8,
        marginBottom: 8,
    },
    exerciseName: {
        fontSize: 15,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    exerciseDesc: {
        fontSize: 12,
        color: theme.colors.muted,
        marginTop: 2,
    },
    muscleBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
        alignSelf: 'flex-start',
    },
    muscleBadgeText: {
        fontSize: 10,
        fontWeight: '600',
    },
    secondaryRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 4,
        marginBottom: 8,
    },
    secondaryBadge: {
        backgroundColor: theme.colors.surfaceMuted,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 4,
    },
    secondaryBadgeText: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    tips: {
        fontSize: 11,
        color: theme.colors.primary,
        marginBottom: 8,
        fontStyle: 'italic',
    },
    exerciseFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    videoLink: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    videoLinkText: {
        fontSize: 11,
        color: theme.colors.success,
    },
    noVideo: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    accessBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    accessBadgeText: {
        fontSize: 11,
    },
    actions: {
        flexDirection: 'row',
        gap: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    actionBtn: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 8,
        borderRadius: theme.borderRadius.lg,
        backgroundColor: theme.colors.surfaceMuted,
    },
    actionBtnDanger: {
        backgroundColor: theme.colors.danger + '15',
    },
    actionBtnText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.muted,
    },
});

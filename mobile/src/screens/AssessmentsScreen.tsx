import React, { useEffect, useMemo, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, RefreshControl, Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader, HeaderActionButton, LoadingScreenState } from '../components/ui';
import AssessmentFormModal from '../components/AssessmentFormModal';
import AssessmentDetailModal from '../components/AssessmentDetailModal';
import ClientPickerModal from '../components/ClientPickerModal';

type Client = {
    id: number;
    name: string;
};

type Assessment = {
    id: number;
    date: string; // mapped from assessmentDate or just date string
    assessmentDate: string;
    clientId: number;
    weightKg?: number;
    heightCm?: number;
    bodyFatPercent?: number; // Backend sends this via compatibility map
    bodyFatPct?: number;     // Native backend field
    // muscleMassKg?: number; // REMOVED: Not in backend
    waistCm?: number;
    chestCm?: number;
    hipCm?: number;   // Renamed from hipsCm
    armCm?: number;   // Renamed from armsCm
    thighCm?: number; // Renamed from thighsCm
    notes?: string;
};

function calcBmi(weightKg?: number, heightCm?: number): number | null {
    if (!weightKg || !heightCm || heightCm === 0) return null;
    const heightM = heightCm / 100;
    return weightKg / (heightM * heightM);
}

function getBmiCategory(bmi: number): { label: string; color: string } {
    if (bmi < 18.5) return { label: 'Abaixo', color: '#06b6d4' };
    if (bmi < 25) return { label: 'Normal', color: '#22c55e' };
    if (bmi < 30) return { label: 'Sobrepeso', color: '#f59e0b' };
    return { label: 'Obesidade', color: '#ef4444' };
}

function formatDate(dateStr: string): string {
    if (!dateStr) return '--';
    let d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

// @ts-ignore
export default function AssessmentsScreen({ user, route }: { user: any, route?: any }) {
    const { theme } = useTheme();
    const navigation = useNavigation<any>();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const isClient = user?.role === 'CLIENT';
    const initialClientId = route?.params?.clientId;
    const [clients, setClients] = useState<Client[]>([]);
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadingAssessments, setLoadingAssessments] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [showClientPicker, setShowClientPicker] = useState(false);
    const [showFormModal, setShowFormModal] = useState(false);
    const [selectedAssessment, setSelectedAssessment] = useState<Assessment | null>(null);

    // ... [UseEffects similar to original] ...
    useEffect(() => {
        if (user?.role === 'CLIENT') {
            fetchAssessments();
        } else {
            fetchClients();
        }
    }, [user?.role]);

    useEffect(() => {
        if (!isClient && selectedClient) {
            fetchAssessments(selectedClient.id);
        }
    }, [selectedClient, isClient]);

    useEffect(() => {
        if (initialClientId && clients.length > 0) {
            const client = clients.find(c => c.id === initialClientId);
            if (client && client.id !== selectedClient?.id) {
                setSelectedClient(client);
            }
        }
    }, [initialClientId, clients]);

    const fetchClients = async () => {
        try {
            const res = await api.get('/clients');
            const data = Array.isArray(res.data) ? res.data : (res.data?.data || []);
            setClients(data);

            if (initialClientId) {
                const preselected = data.find((c: any) => c.id === initialClientId);
                if (preselected) setSelectedClient(preselected);
                else if (data.length > 0 && !selectedClient) setSelectedClient(data[0]);
            } else if (data.length > 0 && !selectedClient) {
                setSelectedClient(data[0]);
            }
        } catch (error: any) {
            const isNetworkError = !error.response || error.message === 'Network Error';
            if (!isNetworkError) {
            }
        } finally {
            setLoading(false);
        }
    };

    const fetchAssessments = async (clientId?: number) => {
        setLoadingAssessments(true);
        try {
            let url = '';

            if (isClient) {
                url = '/my-assessments';
            } else {
                if (!clientId) {
                    setAssessments([]);
                    setLoadingAssessments(false);
                    return;
                }
                url = `/clients/${clientId}/assessments`;
            }

            const res = await api.get(url);
            let data: any[] = [];

            if (Array.isArray(res.data)) data = res.data;
            else if (res.data?.data && Array.isArray(res.data.data)) data = res.data.data;
            else if (res.data?.assessments && Array.isArray(res.data.assessments)) data = res.data.assessments;

            // Normalize data to Assessment type
            const normalized: Assessment[] = data.map(item => ({
                ...item,
                // Ensure date is accessible via .date or .assessmentDate
                date: item.assessmentDate || item.date,
                // Ensure bodyFatPercent is accessible (backend sends bodyFatPercent via map, but also check bodyFatPct)
                bodyFatPercent: item.bodyFatPercent ?? item.bodyFatPct,
            }));

            setAssessments(normalized);
        } catch (error: any) {
            const isNetworkError = !error.response || error.message === 'Network Error';
            if (!isNetworkError) {
            }
            setAssessments([]);
        } finally {
            setLoadingAssessments(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        if (selectedClient) fetchAssessments(selectedClient.id);
        else if (isClient) fetchAssessments();
        else setRefreshing(false);
    };

    // Stats from latest assessment
    const latestStats = useMemo(() => {
        if (!assessments || assessments.length === 0) return null;
        const sorted = [...assessments].sort((a, b) =>
            new Date(b.date).getTime() - new Date(a.date).getTime()
        );
        return sorted[0];
    }, [assessments]);

    // ... [Render Logic] ...

    // Inside Render (Metrics Grid)
    // Needs update to remove MuscleMass and use correct keys


    if (loading) {
        return <LoadingScreenState message="Carregando avaliações..." />;
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Progresso Físico"
                title="Avaliações"
                onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                bordered
                rightAction={
                    !isClient ? (
                        <HeaderActionButton
                            icon="plus"
                            onPress={() => {
                                if (!selectedClient) {
                                    Alert.alert('Atenção', 'Selecione um cliente primeiro');
                                    return;
                                }
                                setShowFormModal(true);
                            }}
                            accessibilityLabel="Nova avaliação"
                        />
                    ) : undefined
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
                {/* CLIENT SELECTOR */}
                <TouchableOpacity
                    style={styles.clientSelector}
                    onPress={() => setShowClientPicker(true)}
                >
                    <View style={styles.clientSelectorContent}>
                        <View style={styles.clientAvatar}>
                            <Text style={styles.clientAvatarText}>
                                {selectedClient?.name?.charAt(0)?.toUpperCase() || '?'}
                            </Text>
                        </View>
                        <View>
                            <Text style={styles.clientSelectorLabel}>Cliente</Text>
                            <Text style={styles.clientSelectorName}>
                                {selectedClient?.name || 'Selecione'}
                            </Text>
                        </View>
                    </View>
                    <Feather name="chevron-down" size={20} color={theme.colors.muted} />
                </TouchableOpacity>

                {/* CLIENT PICKER MODAL */}
                <ClientPickerModal
                    visible={showClientPicker}
                    clients={clients}
                    selectedClientId={selectedClient?.id}
                    onSelect={(client) => setSelectedClient(client)}
                    onClose={() => setShowClientPicker(false)}
                />

                {selectedClient && (
                    <>
                        {/* LATEST STATS */}
                        {latestStats && (
                            <View style={styles.statsGrid}>
                                <View style={[styles.statCard, { borderColor: theme.colors.primary + '40' }]}>
                                    <MaterialCommunityIcons name="scale-bathroom" size={20} color={theme.colors.primary} />
                                    <Text style={styles.statValue}>
                                        {latestStats.weightKg ? `${latestStats.weightKg} kg` : '--'}
                                    </Text>
                                    <Text style={styles.statLabel}>Peso</Text>
                                </View>
                                <View style={[styles.statCard, { borderColor: theme.colors.success + '40' }]}>
                                    <MaterialCommunityIcons name="human-male-height" size={20} color={theme.colors.success} />
                                    <Text style={styles.statValue}>
                                        {latestStats.heightCm ? `${latestStats.heightCm} cm` : '--'}
                                    </Text>
                                    <Text style={styles.statLabel}>Altura</Text>
                                </View>
                                <View style={[styles.statCard, { borderColor: '#f59e0b40' }]}>
                                    <Feather name="percent" size={20} color="#f59e0b" />
                                    <Text style={styles.statValue}>
                                        {latestStats.bodyFatPercent ? `${latestStats.bodyFatPercent}%` : '--'}
                                    </Text>
                                    <Text style={styles.statLabel}>Gordura</Text>
                                </View>
                            </View>
                        )}

                        {/* BMI CARD */}
                        {latestStats?.weightKg && latestStats?.heightCm && (
                            <View style={styles.bmiCard}>
                                <View style={styles.bmiHeader}>
                                    <Feather name="activity" size={18} color={theme.colors.primary} />
                                    <Text style={styles.bmiTitle}>IMC</Text>
                                </View>
                                {(() => {
                                    const bmi = calcBmi(latestStats.weightKg, latestStats.heightCm);
                                    if (!bmi) return null;
                                    const category = getBmiCategory(bmi);
                                    return (
                                        <View style={styles.bmiContent}>
                                            <Text style={styles.bmiValue}>{bmi.toFixed(1)}</Text>
                                            <View style={[styles.bmiBadge, { backgroundColor: category.color + '20' }]}>
                                                <Text style={[styles.bmiBadgeText, { color: category.color }]}>
                                                    {category.label}
                                                </Text>
                                            </View>
                                        </View>
                                    );
                                })()}
                            </View>
                        )}

                        {/* WEIGHT TREND CHART */}
                        {assessments.length >= 2 && (() => {
                            const sorted = [...assessments]
                                .filter(a => a.weightKg)
                                .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                                .slice(-6); // Last 6 assessments

                            if (sorted.length < 2) return null;

                            const weights = sorted.map(a => a.weightKg!);
                            const minWeight = Math.min(...weights);
                            const maxWeight = Math.max(...weights);
                            const range = maxWeight - minWeight || 1;

                            const firstWeight = weights[0];
                            const lastWeight = weights[weights.length - 1];
                            const diff = lastWeight - firstWeight;
                            const diffColor = diff < 0 ? theme.colors.success : diff > 0 ? '#f59e0b' : theme.colors.muted;

                            return (
                                <View style={styles.chartCard}>
                                    <View style={styles.chartHeader}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                            <View style={[styles.iconBox, { backgroundColor: theme.colors.primary + '15' }]}>
                                                <MaterialCommunityIcons name="chart-line" size={16} color={theme.colors.primary} />
                                            </View>
                                            <Text style={styles.chartTitle}>Evolução do Peso</Text>
                                        </View>
                                        <View style={[styles.diffBadge, { backgroundColor: diffColor + '20' }]}>
                                            <Text style={[styles.diffText, { color: diffColor }]}>
                                                {diff > 0 ? '+' : ''}{diff.toFixed(1)} kg
                                            </Text>
                                        </View>
                                    </View>

                                    <View style={styles.chartContainer}>
                                        {sorted.map((a, i) => {
                                            const heightPercent = ((a.weightKg! - minWeight) / range) * 60 + 20;
                                            const date = new Date(a.date);
                                            return (
                                                <View key={a.id} style={styles.chartBarContainer}>
                                                    <Text style={styles.chartBarValue}>{a.weightKg}</Text>
                                                    <View style={[styles.chartBar, { height: `${heightPercent}%` }]} />
                                                    <Text style={styles.chartBarLabel}>
                                                        {date.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}
                                                    </Text>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        })()}

                        {/* ASSESSMENT HISTORY */}
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                    <View style={styles.iconBox}>
                                        <Feather name="calendar" size={16} color={theme.colors.primary} />
                                    </View>
                                    <Text style={styles.sectionTitle}>Histórico</Text>
                                </View>
                                <Text style={styles.countBadge}>{assessments.length}</Text>
                            </View>

                            {loadingAssessments ? (
                                <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 20 }} />
                            ) : assessments.length === 0 ? (
                                <View style={styles.emptyState}>
                                    <MaterialCommunityIcons name="clipboard-text-outline" size={48} color={theme.colors.muted} />
                                    <Text style={styles.emptyTitle}>Nenhuma avaliação</Text>
                                    <Text style={styles.emptySubtitle}>Registre a primeira avaliação</Text>
                                </View>
                            ) : (
                                <View style={styles.assessmentsList}>
                                    {assessments.map(assessment => {
                                        const bmi = calcBmi(assessment.weightKg, assessment.heightCm);
                                        const bmiCategory = bmi ? getBmiCategory(bmi) : null;

                                        return (
                                            <View key={assessment.id} style={styles.assessmentCard}>
                                                <View style={styles.assessmentHeader}>
                                                    <View style={styles.dateContainer}>
                                                        <Feather name="calendar" size={14} color={theme.colors.primary} />
                                                        <Text style={styles.dateText}>{formatDate(assessment.date)}</Text>
                                                    </View>
                                                    {bmiCategory && (
                                                        <View style={[styles.bmiSmallBadge, { backgroundColor: bmiCategory.color + '20' }]}>
                                                            <Text style={[styles.bmiSmallText, { color: bmiCategory.color }]}>
                                                                IMC {bmi?.toFixed(1)}
                                                            </Text>
                                                        </View>
                                                    )}
                                                </View>

                                                <View style={styles.metricsGrid}>
                                                    {assessment.weightKg && (
                                                        <View style={styles.metricItem}>
                                                            <MaterialCommunityIcons name="scale-bathroom" size={16} color={theme.colors.muted} />
                                                            <Text style={styles.metricValue}>{assessment.weightKg} kg</Text>
                                                        </View>
                                                    )}
                                                    {assessment.heightCm && (
                                                        <View style={styles.metricItem}>
                                                            <MaterialCommunityIcons name="human-male-height" size={16} color={theme.colors.muted} />
                                                            <Text style={styles.metricValue}>{assessment.heightCm} cm</Text>
                                                        </View>
                                                    )}
                                                    {assessment.bodyFatPercent && (
                                                        <View style={styles.metricItem}>
                                                            <Feather name="percent" size={16} color={theme.colors.muted} />
                                                            <Text style={styles.metricValue}>{assessment.bodyFatPercent}%</Text>
                                                        </View>
                                                    )}
                                                    {/* Muscle Mass removed - not in DB */}
                                                </View>

                                                {(assessment.waistCm || assessment.chestCm || assessment.hipCm) && (
                                                    <View style={styles.measurementsRow}>
                                                        {assessment.waistCm && (
                                                            <Text style={styles.measurementText}>Cintura: {assessment.waistCm}cm</Text>
                                                        )}
                                                        {assessment.chestCm && (
                                                            <Text style={styles.measurementText}>Peito: {assessment.chestCm}cm</Text>
                                                        )}
                                                        {assessment.hipCm && (
                                                            <Text style={styles.measurementText}>Quadril: {assessment.hipCm}cm</Text>
                                                        )}
                                                    </View>
                                                )}

                                                {assessment.notes && (
                                                    <Text style={styles.notes} numberOfLines={2}>{assessment.notes}</Text>
                                                )}

                                                <View style={styles.cardActions}>
                                                    <TouchableOpacity style={styles.cardActionBtn} onPress={() => setSelectedAssessment(assessment)} accessibilityRole="button" accessibilityLabel="Editar avaliação">
                                                        <Feather name="edit-3" size={14} color={theme.colors.muted} />
                                                    </TouchableOpacity>
                                                    <TouchableOpacity style={styles.cardActionBtn} onPress={() => {
                                                        Alert.alert('Excluir avaliação?', '', [
                                                            { text: 'Cancelar', style: 'cancel' },
                                                            {
                                                                text: 'Excluir',
                                                                style: 'destructive',
                                                                onPress: async () => {
                                                                    try {
                                                                        await api.delete(`/clients/${selectedClient.id}/assessments/${assessment.id}`);
                                                                        if (selectedClient) fetchAssessments(selectedClient.id);
                                                                    } catch (e) {
                                                                        Alert.alert('Erro', 'Falha ao excluir');
                                                                    }
                                                                }
                                                            }
                                                        ]);
                                                    }} accessibilityRole="button" accessibilityLabel="Excluir">
                                                        <Feather name="trash-2" size={14} color={theme.colors.danger} />
                                                    </TouchableOpacity>
                                                </View>
                                            </View>
                                        );
                                    })}
                                </View>
                            )}
                        </View>
                    </>
                )}
            </ScrollView>

            {/* Assessment Form Modal */}
            {selectedClient && (
                <AssessmentFormModal
                    visible={showFormModal}
                    clientId={selectedClient.id}
                    onClose={() => setShowFormModal(false)}
                    onSaved={() => {
                        fetchAssessments(selectedClient.id);
                        setShowFormModal(false);
                    }}
                />
            )}

            {/* Assessment Detail Modal */}
            <AssessmentDetailModal
                visible={!!selectedAssessment}
                assessment={selectedAssessment}
                onClose={() => setSelectedAssessment(null)}
                onUpdated={() => {
                    if (selectedClient) fetchAssessments(selectedClient.id);
                    setSelectedAssessment(null);
                }}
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
    clientSelector: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    clientSelectorContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    clientAvatar: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    clientAvatarText: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    clientSelectorLabel: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    clientSelectorName: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: theme.spacing.m,
    },
    statCard: {
        flex: 1,
        alignItems: 'center',
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        padding: 12,
        gap: 4,
    },
    statValue: {
        fontSize: 16,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    statLabel: {
        fontSize: 10,
        color: theme.colors.muted,
    },
    bmiCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    bmiHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 8,
    },
    bmiTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    bmiContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    bmiValue: {
        fontSize: 26,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    bmiBadge: {
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderRadius: 99,
    },
    bmiBadgeText: {
        fontSize: 12,
        fontWeight: '600',
    },
    // Chart styles
    chartCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    chartHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    chartTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    diffBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    diffText: {
        fontSize: 12,
        fontWeight: '600',
    },
    chartContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'flex-end',
        height: 120,
    },
    chartBarContainer: {
        alignItems: 'center',
        flex: 1,
    },
    chartBarValue: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 4,
    },
    chartBar: {
        width: 24,
        backgroundColor: theme.colors.primary,
        borderRadius: 4,
        minHeight: 8,
    },
    chartBarLabel: {
        fontSize: 9,
        color: theme.colors.muted,
        marginTop: 4,
        textAlign: 'center',
    },
    section: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    iconBox: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center',
        justifyContent: 'center',
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    countBadge: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.primary,
        backgroundColor: theme.colors.primary + '15',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 40,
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
    assessmentsList: {
        gap: 12,
    },
    assessmentCard: {
        backgroundColor: theme.colors.surfaceMuted + '50',
        borderRadius: theme.borderRadius.lg,
        padding: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    assessmentHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    dateContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    dateText: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    bmiSmallBadge: {
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 99,
    },
    bmiSmallText: {
        fontSize: 10,
        fontWeight: '600',
    },
    metricsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 8,
    },
    metricItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    metricValue: {
        fontSize: 13,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
    measurementsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 8,
    },
    measurementText: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    notes: {
        fontSize: 11,
        color: theme.colors.muted,
        fontStyle: 'italic',
        marginBottom: 8,
    },
    cardActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 8,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    cardActionBtn: {
        width: 32,
        height: 32,
        borderRadius: 8,
        backgroundColor: theme.colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

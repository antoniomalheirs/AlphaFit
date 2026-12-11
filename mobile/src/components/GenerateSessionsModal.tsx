
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Alert, TextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import api from '../lib/api';
import DismissableModal from './DismissableModal';

// Theme colors
const THEME_DARK = {
    background: '#09090b',
    surface: '#18181b',
    surfaceHighlight: '#27272a',
    border: '#27272a',
    primary: '#6366f1',
    primaryHighlight: '#818cf8',
    primaryBg: 'rgba(99, 102, 241, 0.2)',
    text: '#fafafa',
    textMuted: '#a1a1aa',
    danger: '#ef4444',
    success: '#10b981',
};

type Client = {
    id: number;
    name: string;
};

type ClientTaskOption = {
    id: number;
    title: string | null;
    trainingType: string | null;
};

type Params = {
    visible: boolean;
    onClose: () => void;
    onSuccess: () => void;
    clients: Client[];
};

const PERIOD_OPTIONS = [
    { value: 1, label: "1 semana" },
    { value: 2, label: "2 semanas" },
    { value: 4, label: "4 semanas" },
    { value: 8, label: "8 semanas" },
    { value: 12, label: "12 semanas" },
];

const TIME_PRESETS = [
    { value: "06:00", label: "06:00" },
    { value: "09:00", label: "09:00" },
    { value: "12:00", label: "12:00" },
    { value: "14:00", label: "14:00" },
    { value: "18:00", label: "18:00" },
    { value: "20:00", label: "20:00" },
];

const WEEKDAYS_PT: Record<number, string> = {
    0: "Dom", 1: "Seg", 2: "Ter", 3: "Qua", 4: "Qui", 5: "Sex", 6: "Sáb",
};

export default function GenerateSessionsModal({ visible, onClose, onSuccess, clients }: Params) {
    const [loading, setLoading] = useState(false);
    const [step, setStep] = useState<'configure' | 'preview'>('configure');

    // State Variables matching Web
    const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
    const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
    const [clientTasks, setClientTasks] = useState<ClientTaskOption[]>([]);
    const [loadingTasks, setLoadingTasks] = useState(false);
    const [weeksAhead, setWeeksAhead] = useState(4);
    const [defaultTime, setDefaultTime] = useState("09:00");

    // Preview state
    const [previewData, setPreviewData] = useState<any[]>([]);
    const [excludedDates, setExcludedDates] = useState<Set<string>>(new Set());

    // Reset on open
    useEffect(() => {
        if (visible) {
            handleReset();
        }
    }, [visible]);

    // Fetch tasks when client selected (Web logic)
    useEffect(() => {
        if (selectedClientId) {
            setLoadingTasks(true);
            setSelectedTaskId(null);

            api.get(`/client-tasks?clientId=${selectedClientId}`)
                .then(res => {
                    // API returns { ok, data: { items: [...] } } or similar nested structure
                    const responseData = res.data.data || res.data;
                    const items = responseData.items || responseData || [];
                    const taskList = Array.isArray(items) ? items : [];


                    setClientTasks(taskList.map((t: any) => ({
                        id: t.id,
                        title: t.title ?? null,
                        trainingType: t.trainingType ?? null,
                    })));
                })
                .catch(err => {
                    setClientTasks([]);
                })
                .finally(() => {
                    setLoadingTasks(false);
                });
        } else {
            setClientTasks([]);
            setSelectedTaskId(null);
        }
    }, [selectedClientId]);

    const handlePreview = async () => {
        setLoading(true);
        try {
            const payload = {
                weeksAhead,
                clientId: selectedClientId || undefined,
                taskId: selectedTaskId || undefined,
                defaultTime,
                preview: true
            };

            const res = await api.post('/training-sessions/generate', payload);

            // API returns { ok, data: { ... }, requestId } - actual payload is in res.data.data
            const responseData = res.data.data || res.data; // Fallback for both structures
            const sessions = responseData.sessions || [];
            setPreviewData(sessions);
            setExcludedDates(new Set());
            setStep('preview');
        } catch (e: any) {
            Alert.alert('Erro', e.response?.data?.message || 'Falha ao gerar preview');
        } finally {
            setLoading(false);
        }
    };

    const handleConfirm = async () => {
        // Proteção contra duplo clique
        if (loading) return;

        setLoading(true);

        let responseData: any = null;
        let apiSuccess = false;

        try {
            const payload = {
                weeksAhead,
                clientId: selectedClientId || undefined,
                taskId: selectedTaskId || undefined,
                defaultTime,
                excludeDates: Array.from(excludedDates),
            };

            const res = await api.post('/training-sessions/generate', payload);
            responseData = res.data.data || res.data;
            apiSuccess = true;
        } catch (e: any) {

            // Verificar se a resposta existe mesmo com erro (pode ter salvo)
            const errorResponseData = e.response?.data?.data || e.response?.data;
            if (errorResponseData?.generated || errorResponseData?.message?.includes('sucesso') || errorResponseData?.message?.includes('criadas')) {
                // API retornou sucesso mas axios detectou algo como erro
                responseData = errorResponseData;
                apiSuccess = true;
            } else {
                // Mostrar erro para o usuário
                const errorMsg = e.response?.data?.data?.message || e.response?.data?.message || e.message || 'Falha ao gerar sessões';
                Alert.alert('Erro', errorMsg);
            }
        } finally {
            setLoading(false);
        }

        // Se API teve sucesso, executar callbacks (fora do try-catch da API)
        if (apiSuccess && responseData) {
            handleReset();
            onClose();
            onSuccess();

            // Mostrar sucesso
            setTimeout(() => {
                Alert.alert("Sucesso", responseData.message || `${responseData.generated || 0} sessões criadas!`);
            }, 100);
        }
    };

    const handleReset = () => {
        setStep('configure');
        setPreviewData([]);
        setExcludedDates(new Set());
    };

    const handleRemoveSession = (dateISO: string) => {
        setExcludedDates(prev => {
            const next = new Set(prev);
            if (next.has(dateISO)) next.delete(dateISO);
            else next.add(dateISO);
            return next;
        });
    };

    const filteredSessions = previewData.filter(s => !s.alreadyExists && !excludedDates.has(s.dateISO || ""));
    const existingSessions = previewData.filter(s => s.alreadyExists);
    const removedCount = excludedDates.size;

    return (
        <DismissableModal
            visible={visible}
            onClose={onClose}
            contentStyle={styles.container}
        >
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerTitleContainer}>
                    {step === 'preview' && (
                        <TouchableOpacity onPress={() => setStep('configure')} style={{ marginRight: 8 }} accessibilityRole="button" accessibilityLabel="Voltar">
                            <Ionicons name="chevron-back" size={24} color={THEME_DARK.text} />
                        </TouchableOpacity>
                    )}
                    <View style={styles.iconContainer}>
                        <Ionicons name={step === 'configure' ? "construct" : "eye"} size={20} color={THEME_DARK.primaryHighlight} />
                    </View>
                    <Text style={styles.title}>
                        {step === 'configure' ? 'Gerar Sessões' : 'Preview'}
                    </Text>
                </View>
                <TouchableOpacity onPress={onClose} style={{ padding: 4 }} accessibilityRole="button" accessibilityLabel="Fechar">
                    <Ionicons name="close" size={24} color={THEME_DARK.textMuted} />
                </TouchableOpacity>
            </View>

            {/* Content */}
            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                {step === 'configure' ? (
                    <View style={styles.sectionGap}>
                        {/* Cliente */}
                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Cliente</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                <TouchableOpacity
                                    onPress={() => setSelectedClientId(null)}
                                    style={[styles.chip, !selectedClientId ? styles.chipActive : styles.chipInactive]}
                                >
                                    <Text style={!selectedClientId ? styles.chipTextActive : styles.chipTextInactive}>Todos</Text>
                                </TouchableOpacity>
                                {clients.map(client => (
                                    <TouchableOpacity
                                        key={client.id}
                                        onPress={() => setSelectedClientId(client.id)}
                                        style={[styles.chip, selectedClientId === client.id ? styles.chipActive : styles.chipInactive]}
                                    >
                                        <Text style={selectedClientId === client.id ? styles.chipTextActive : styles.chipTextInactive}>
                                            {client.name}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>

                        {/* Tarefa */}
                        {selectedClientId && (
                            <View style={styles.fieldGroup}>
                                <Text style={styles.label}>Tarefa (Opcional)</Text>
                                {loadingTasks ? (
                                    <ActivityIndicator color={THEME_DARK.primaryHighlight} />
                                ) : (
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                        <TouchableOpacity
                                            onPress={() => setSelectedTaskId(null)}
                                            style={[styles.chip, !selectedTaskId ? styles.chipActive : styles.chipInactive]}
                                        >
                                            <Text style={!selectedTaskId ? styles.chipTextActive : styles.chipTextInactive}>Todas</Text>
                                        </TouchableOpacity>
                                        {clientTasks.map(task => (
                                            <TouchableOpacity
                                                key={task.id}
                                                onPress={() => setSelectedTaskId(task.id)}
                                                style={[styles.chip, selectedTaskId === task.id ? styles.chipActive : styles.chipInactive]}
                                            >
                                                <Text style={selectedTaskId === task.id ? styles.chipTextActive : styles.chipTextInactive}>
                                                    {task.title || `Tarefa #${task.id}`}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </ScrollView>
                                )}
                            </View>
                        )}

                        {/* Período */}
                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Período</Text>
                            <View style={styles.wrapContainer}>
                                {PERIOD_OPTIONS.map(opt => (
                                    <TouchableOpacity
                                        key={opt.value}
                                        onPress={() => setWeeksAhead(opt.value)}
                                        style={[styles.chip, weeksAhead === opt.value ? styles.chipActive : styles.chipInactive]}
                                    >
                                        <Text style={weeksAhead === opt.value ? styles.chipTextActive : styles.chipTextInactive}>
                                            {opt.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </View>

                        {/* Horário */}
                        <View style={styles.fieldGroup}>
                            <Text style={styles.label}>Horário Padrão</Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                {TIME_PRESETS.map(opt => (
                                    <TouchableOpacity
                                        key={opt.value}
                                        onPress={() => setDefaultTime(opt.value)}
                                        style={[styles.chip, defaultTime === opt.value ? styles.chipActive : styles.chipInactive]}
                                    >
                                        <Text style={defaultTime === opt.value ? styles.chipTextActive : styles.chipTextInactive}>
                                            {opt.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                            <TextInput
                                value={defaultTime}
                                onChangeText={setDefaultTime}
                                style={styles.input}
                                placeholder="HH:mm"
                                placeholderTextColor={THEME_DARK.textMuted}
                            />
                        </View>
                    </View>
                ) : (
                    // STEP: PREVIEW
                    <View style={styles.sectionGap}>
                        <View style={styles.summaryCard}>
                            <View>
                                <Text style={styles.summaryTitle}>{filteredSessions.length}</Text>
                                <Text style={styles.summarySubtitle}>novas sessões</Text>
                            </View>
                            {removedCount > 0 && (
                                <Text style={styles.removedText}>{removedCount} removidas</Text>
                            )}
                        </View>

                        {existingSessions.length > 0 && (
                            <View style={styles.infoCard}>
                                <Ionicons name="checkmark-circle" size={16} color="#3b82f6" />
                                <Text style={styles.infoText}>{existingSessions.length} sessões já existem</Text>
                            </View>
                        )}

                        {previewData.map((session, idx) => {
                            const isExcluded = excludedDates.has(session.dateISO || "");
                            const isExisting = session.alreadyExists;
                            const date = new Date(session.scheduledAt);

                            return (
                                <View
                                    key={`${session.clientTaskId}-${session.dateISO}-${idx}`}
                                    style={[
                                        styles.sessionCard,
                                        isExisting ? styles.sessionExisting : (isExcluded ? styles.sessionExcluded : styles.sessionNew)
                                    ]}
                                >
                                    <View style={{ flex: 1, marginRight: 8 }}>
                                        <View style={styles.sessionHeader}>
                                            <Text style={styles.sessionTitle} numberOfLines={1}>{session.taskTitle}</Text>
                                            {isExisting && <Text style={styles.existingTag}>Existente</Text>}
                                        </View>
                                        <Text style={styles.sessionDate}>
                                            {WEEKDAYS_PT[date.getDay()]} {date.toLocaleDateString('pt-BR')} às {date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                            {session.clientName ? ` • ${session.clientName}` : ''}
                                        </Text>
                                    </View>

                                    {!isExisting && (
                                        <TouchableOpacity onPress={() => handleRemoveSession(session.dateISO || "")} style={{ padding: 4 }} accessibilityRole="button" accessibilityLabel="Remover sessão de treino">
                                            <Ionicons
                                                name={isExcluded ? "refresh-circle" : "trash-outline"}
                                                size={22}
                                                color={isExcluded ? THEME_DARK.success : THEME_DARK.danger}
                                            />
                                        </TouchableOpacity>
                                    )}
                                </View>
                            );
                        })}

                        {filteredSessions.length === 0 && (
                            <View style={styles.emptyState}>
                                <Ionicons name="alert-circle-outline" size={32} color={THEME_DARK.textMuted} />
                                <Text style={styles.emptyStateText}>Nenhuma sessão nova para criar</Text>
                            </View>
                        )}
                    </View>
                )}
            </ScrollView>

            {/* Footer */}
            <View style={styles.footer}>
                {step === 'configure' ? (
                    <TouchableOpacity
                        onPress={handlePreview}
                        disabled={loading}
                        style={styles.primaryButton}
                    >
                        {loading && <ActivityIndicator color="#FFF" style={{ marginRight: 8 }} />}
                        <Text style={styles.primaryButtonText}>Ver Preview</Text>
                    </TouchableOpacity>
                ) : (
                    <View style={styles.footerRow}>
                        <TouchableOpacity
                            onPress={() => setStep('configure')}
                            style={styles.secondaryButton}
                        >
                            <Text style={styles.secondaryButtonText}>Voltar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={handleConfirm}
                            disabled={loading || filteredSessions.length === 0}
                            style={[
                                styles.confirmButton,
                                filteredSessions.length === 0 ? { backgroundColor: THEME_DARK.surfaceHighlight } : {}
                            ]}
                        >
                            {loading && <ActivityIndicator color="#FFF" style={{ marginRight: 8 }} />}
                            <Text style={styles.confirmButtonText}>Confirmar ({filteredSessions.length})</Text>
                        </TouchableOpacity>
                    </View>
                )}
            </View>
        </DismissableModal>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: THEME_DARK.surface,
        height: '90%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: THEME_DARK.border,
    },
    headerTitleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    iconContainer: {
        padding: 8,
        backgroundColor: THEME_DARK.primaryBg,
        borderRadius: 8,
        marginRight: 8,
    },
    title: {
        fontSize: 18,
        fontWeight: 'bold',
        color: THEME_DARK.text,
    },
    content: {
        flex: 1,
        padding: 16,
    },
    sectionGap: {
        gap: 24,
        paddingBottom: 24,
    },
    fieldGroup: {
        gap: 8,
    },
    label: {
        color: THEME_DARK.textMuted,
        fontWeight: '500',
        marginBottom: 4,
    },
    chip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
        borderWidth: 1,
        marginRight: 8,
    },
    chipActive: {
        backgroundColor: THEME_DARK.primaryBg,
        borderColor: THEME_DARK.primary,
    },
    chipInactive: {
        backgroundColor: THEME_DARK.surfaceHighlight,
        borderColor: THEME_DARK.border,
    },
    chipTextActive: {
        color: THEME_DARK.primaryHighlight,
    },
    chipTextInactive: {
        color: THEME_DARK.textMuted,
    },
    wrapContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    input: {
        backgroundColor: THEME_DARK.surfaceHighlight,
        color: THEME_DARK.text,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: THEME_DARK.border,
        marginTop: 8,
    },
    footer: {
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: THEME_DARK.border,
        paddingBottom: 32,
        backgroundColor: THEME_DARK.surface,
    },
    primaryButton: {
        backgroundColor: THEME_DARK.primary,
        padding: 16,
        borderRadius: 12,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    primaryButtonText: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 16,
    },
    footerRow: {
        flexDirection: 'row',
        gap: 12,
    },
    secondaryButton: {
        flex: 1,
        backgroundColor: THEME_DARK.surfaceHighlight,
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: THEME_DARK.border,
    },
    secondaryButtonText: {
        color: THEME_DARK.textMuted,
        fontWeight: 'bold',
    },
    confirmButton: {
        flex: 2,
        backgroundColor: THEME_DARK.success,
        padding: 16,
        borderRadius: 12,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    confirmButtonText: {
        color: '#FFF',
        fontWeight: 'bold',
        fontSize: 16,
    },
    summaryCard: {
        backgroundColor: THEME_DARK.surfaceHighlight,
        padding: 12,
        borderRadius: 8,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    summaryTitle: {
        fontWeight: 'bold',
        color: THEME_DARK.text,
        fontSize: 24,
    },
    summarySubtitle: {
        color: THEME_DARK.textMuted,
        fontSize: 12,
    },
    removedText: {
        color: '#f59e0b',
        fontSize: 12,
    },
    infoCard: {
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        padding: 12,
        borderRadius: 8,
        borderColor: 'rgba(59, 130, 246, 0.2)',
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    infoText: {
        color: '#60a5fa',
        fontSize: 14,
    },
    sessionCard: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 12,
        borderRadius: 8,
        borderWidth: 1,
        marginBottom: 8,
    },
    sessionExisting: {
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderColor: 'rgba(59, 130, 246, 0.2)',
    },
    sessionExcluded: {
        backgroundColor: 'rgba(39, 39, 42, 0.5)',
        borderColor: THEME_DARK.border,
        opacity: 0.5,
    },
    sessionNew: {
        backgroundColor: THEME_DARK.surfaceHighlight,
        borderColor: THEME_DARK.border,
    },
    sessionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 4,
    },
    sessionTitle: {
        fontWeight: 'bold',
        color: THEME_DARK.text,
        fontSize: 16,
    },
    existingTag: {
        fontSize: 10,
        color: '#60a5fa',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        paddingHorizontal: 4,
        borderRadius: 4,
        overflow: 'hidden',
    },
    sessionDate: {
        color: THEME_DARK.textMuted,
        fontSize: 12,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 32,
    },
    emptyStateText: {
        color: THEME_DARK.textMuted,
        marginTop: 8,
    },
});

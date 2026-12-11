import React, { useState, useMemo, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    Modal, TextInput, ActivityIndicator, Alert
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import DismissableModal from './DismissableModal';

type Client = {
    id: number;
    name: string;
    email?: string;
};

type Task = {
    id: number;
    title: string;
    exerciseCount?: number;
};

type Props = {
    visible: boolean;
    onClose: () => void;
    onThreadCreated: (threadId: number) => void;
    user: any;
};

export default function NewChatModal({ visible, onClose, onThreadCreated, user }: Props) {
    const { theme } = useTheme();
    const { height } = useResponsive();
    const styles = getStyles(theme, height);
    const [step, setStep] = useState<'client' | 'task'>('client');
    const [clients, setClients] = useState<Client[]>([]);
    const [tasks, setTasks] = useState<Task[]>([]);
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [loadingTasks, setLoadingTasks] = useState(false);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        if (visible) {
            fetchClients();
            setStep('client');
            setSelectedClient(null);
            setSearch('');
        }
    }, [visible]);

    const fetchClients = async () => {
        setLoading(true);
        try {
            const res = await api.get('/clients');
            const data = res.data?.data || res.data;
            setClients(Array.isArray(data) ? data : []);
        } catch (error) {
        } finally {
            setLoading(false);
        }
    };

    const fetchTasks = async (clientId: number) => {
        setLoadingTasks(true);
        try {
            const res = await api.get(`/client-tasks?clientId=${clientId}`);
            const data = res.data?.data || res.data;
            setTasks(Array.isArray(data) ? data : []);
        } catch (error) {
        } finally {
            setLoadingTasks(false);
        }
    };

    const handleClientSelect = (client: Client) => {
        setSelectedClient(client);
        setStep('task');
        setSearch('');
        fetchTasks(client.id);
    };

    const handleTaskSelect = async (taskId: number) => {
        if (!selectedClient) return;

        setCreating(true);
        try {
            // Find or create thread
            const res = await api.post('/feedback/thread', {
                clientId: selectedClient.id,
                clientTaskId: taskId,
                trainerId: user.id,
            });
            const thread = res.data?.data || res.data;
            Alert.alert('Sucesso', 'Conversa iniciada!');
            onThreadCreated(thread.id);
            onClose();
        } catch (error: any) {
            Alert.alert('Erro', error.response?.data?.message || 'Falha ao iniciar conversa');
        } finally {
            setCreating(false);
        }
    };

    const handleBack = () => {
        setStep('client');
        setSelectedClient(null);
        setSearch('');
    };

    const filteredClients = useMemo(() => {
        if (!search.trim()) return clients;
        return clients.filter(c =>
            c.name.toLowerCase().includes(search.toLowerCase())
        );
    }, [clients, search]);

    return (
        <DismissableModal visible={visible} onClose={onClose} contentStyle={styles.modal}>
            <View>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerIcon}>
                        <Feather name="message-square" size={20} color={theme.colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.title}>Nova Conversa</Text>
                        <Text style={styles.subtitle}>
                            {step === 'client' ? 'Selecione um aluno' : 'Selecione um treino'}
                        </Text>
                    </View>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Steps Indicator */}
                <View style={styles.stepsRow}>
                    <View style={[styles.stepCircle, step === 'client' && styles.stepActive]}>
                        <Text style={[styles.stepText, step === 'client' && styles.stepTextActive]}>1</Text>
                    </View>
                    <View style={styles.stepLine} />
                    <View style={[styles.stepCircle, step === 'task' && styles.stepActive]}>
                        <Text style={[styles.stepText, step === 'task' && styles.stepTextActive]}>2</Text>
                    </View>
                </View>

                {/* Step 1: Client */}
                {step === 'client' && (
                    <View style={styles.content}>
                        {/* Search */}
                        <View style={styles.searchContainer}>
                            <Feather name="search" size={18} color={theme.colors.muted} style={styles.searchIcon} />
                            <TextInput
                                style={styles.searchInput}
                                value={search}
                                onChangeText={setSearch}
                                placeholder="Buscar aluno..."
                                placeholderTextColor={theme.colors.muted}
                            />
                        </View>

                        <ScrollView style={styles.listContainer}>
                            {loading ? (
                                <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 40 }} />
                            ) : filteredClients.length === 0 ? (
                                <View style={styles.emptyState}>
                                    <Feather name="users" size={40} color={theme.colors.muted} />
                                    <Text style={styles.emptyText}>Nenhum aluno encontrado</Text>
                                </View>
                            ) : (
                                filteredClients.map(client => (
                                    <TouchableOpacity
                                        key={client.id}
                                        style={styles.listItem}
                                        onPress={() => handleClientSelect(client)}
                                    >
                                        <View style={styles.listItemIcon}>
                                            <Feather name="user" size={18} color={theme.colors.primary} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.listItemTitle}>{client.name}</Text>
                                            {client.email && (
                                                <Text style={styles.listItemSubtitle}>{client.email}</Text>
                                            )}
                                        </View>
                                        <Feather name="chevron-right" size={18} color={theme.colors.muted} />
                                    </TouchableOpacity>
                                ))
                            )}
                        </ScrollView>
                    </View>
                )}

                {/* Step 2: Task */}
                {step === 'task' && selectedClient && (
                    <View style={styles.content}>
                        {/* Selected Client */}
                        <View style={styles.selectedBanner}>
                            <Feather name="user" size={16} color={theme.colors.primary} />
                            <Text style={styles.selectedBannerText}>{selectedClient.name}</Text>
                            <TouchableOpacity onPress={handleBack}>
                                <Text style={styles.changeText}>Alterar</Text>
                            </TouchableOpacity>
                        </View>

                        <ScrollView style={styles.listContainer}>
                            {loadingTasks ? (
                                <ActivityIndicator color={theme.colors.primary} style={{ marginTop: 40 }} />
                            ) : tasks.length === 0 ? (
                                <View style={styles.emptyState}>
                                    <MaterialCommunityIcons name="dumbbell" size={40} color={theme.colors.muted} />
                                    <Text style={styles.emptyText}>Nenhum treino encontrado</Text>
                                    <Text style={styles.emptySubtext}>Este aluno não possui treinos</Text>
                                </View>
                            ) : (
                                tasks.map(task => (
                                    <TouchableOpacity
                                        key={task.id}
                                        style={[styles.listItem, creating && styles.listItemDisabled]}
                                        onPress={() => handleTaskSelect(task.id)}
                                        disabled={creating}
                                    >
                                        <View style={[styles.listItemIcon, { backgroundColor: '#22c55e20' }]}>
                                            <MaterialCommunityIcons name="dumbbell" size={18} color="#22c55e" />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.listItemTitle}>{task.title}</Text>
                                            <Text style={styles.listItemSubtitle}>
                                                {task.exerciseCount || 0} exercícios
                                            </Text>
                                        </View>
                                        {creating ? (
                                            <ActivityIndicator size="small" color={theme.colors.primary} />
                                        ) : (
                                            <Feather name="message-square" size={18} color={theme.colors.muted} />
                                        )}
                                    </TouchableOpacity>
                                ))
                            )}
                        </ScrollView>
                    </View>
                )}
            </View>
        </DismissableModal>
    );
}

const getStyles = (theme: any, height: number) => StyleSheet.create({
    modal: {
        backgroundColor: theme.colors.surface,
        maxHeight: '85%',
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
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    subtitle: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    stepsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 16,
        gap: 8,
    },
    stepCircle: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: theme.colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepActive: {
        backgroundColor: theme.colors.primary,
    },
    stepText: {
        fontSize: 12,
        fontWeight: '700',
        color: theme.colors.muted,
    },
    stepTextActive: {
        color: theme.colors.primaryForeground,
    },
    stepLine: {
        flex: 1,
        height: 2,
        backgroundColor: theme.colors.border,
    },
    content: {
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        paddingHorizontal: 14,
        marginBottom: 16,
    },
    searchIcon: {
        marginRight: 10,
    },
    searchInput: {
        flex: 1,
        paddingVertical: 14,
        fontSize: 14,
        color: theme.colors.foreground,
    },
    listContainer: {
        maxHeight: Math.min(350, Math.round(height * 0.45)),
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    emptyText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginTop: 12,
    },
    emptySubtext: {
        fontSize: 12,
        color: theme.colors.muted,
        marginTop: 4,
    },
    listItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        marginBottom: 10,
    },
    listItemDisabled: {
        opacity: 0.6,
    },
    listItemIcon: {
        width: 40,
        height: 40,
        borderRadius: 10,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    listItemTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    listItemSubtitle: {
        fontSize: 11,
        color: theme.colors.muted,
        marginTop: 2,
    },
    selectedBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.primary + '15',
        borderRadius: 10,
        padding: 12,
        marginBottom: 16,
    },
    selectedBannerText: {
        flex: 1,
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    changeText: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.primary,
    },
});

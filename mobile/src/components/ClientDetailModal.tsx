import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Alert, ActivityIndicator, Switch, Linking
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type Client = {
    id: number;
    name: string;
    email?: string;
    phone?: string;
    notes?: string;
    active: boolean;
};

type Props = {
    visible: boolean;
    client: Client | null;
    onClose: () => void;
    onUpdated: () => void;
};

export default function ClientDetailModal({ visible, client, onClose, onUpdated }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const navigation = useNavigation<any>();
    const [isEditing, setIsEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        notes: '',
    });

    useEffect(() => {
        if (client) {
            setForm({
                name: client.name || '',
                email: client.email || '',
                phone: client.phone || '',
                notes: client.notes || '',
            });
            setIsEditing(false);
        }
    }, [client]);

    const handleSave = async () => {
        if (!client) return;
        setSaving(true);
        try {
            await api.put(`/clients/${client.id}`, {
                name: form.name.trim(),
                email: form.email.trim(),
                phone: form.phone.trim() || null,
                notes: form.notes.trim() || null,
            });
            Alert.alert('Sucesso', 'Cliente atualizado!');
            setIsEditing(false);
            onUpdated();
        } catch (error: any) {
            Alert.alert('Erro', error.response?.data?.message || 'Falha ao atualizar');
        } finally {
            setSaving(false);
        }
    };

    const handleToggleActive = async () => {
        if (!client) return;
        Alert.alert(
            client.active ? 'Desativar cliente?' : 'Ativar cliente?',
            client.active
                ? 'O cliente não poderá acessar o app.'
                : 'O cliente poderá acessar o app.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: client.active ? 'Desativar' : 'Ativar',
                    style: client.active ? 'destructive' : 'default',
                    onPress: async () => {
                        try {
                            await api.patch(`/clients/${client.id}`, { active: !client.active });
                            onUpdated();
                            onClose();
                        } catch (error) {
                            Alert.alert('Erro', 'Falha ao alterar status');
                        }
                    }
                }
            ]
        );
    };

    const handleDelete = async () => {
        if (!client) return;
        Alert.alert(
            'Excluir cliente?',
            'Esta ação não pode ser desfeita. Todas as tarefas e avaliações serão excluídas.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Excluir',
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            await api.delete(`/clients/${client.id}`);
                            Alert.alert('Sucesso', 'Cliente excluído');
                            onUpdated();
                            onClose();
                        } catch (error) {
                            Alert.alert('Erro', 'Falha ao excluir cliente');
                        }
                    }
                }
            ]
        );
    };

    const handleCall = () => {
        if (client?.phone) {
            Linking.openURL(`tel:${client.phone}`);
        }
    };

    const handleEmail = () => {
        if (client?.email) {
            Linking.openURL(`mailto:${client.email}`);
        }
    };

    if (!client) return null;

    return (
        <DismissableModal
            visible={visible}
            onClose={onClose}
            contentStyle={styles.modal}
        >
            <View>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerLeft}>
                        <View style={styles.avatar}>
                            <Text style={styles.avatarText}>
                                {client.name?.charAt(0)?.toUpperCase()}
                            </Text>
                        </View>
                        <View>
                            <Text style={styles.name}>{client.name}</Text>
                            <View style={[styles.statusBadge, client.active ? styles.statusActive : styles.statusInactive]}>
                                <Text style={[styles.statusText, client.active ? styles.statusTextActive : styles.statusTextInactive]}>
                                    {client.active ? 'Ativo' : 'Inativo'}
                                </Text>
                            </View>
                        </View>
                    </View>
                    <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                <ScrollView style={styles.content}>
                    {/* Quick Actions */}
                    <View style={styles.quickActions}>
                        <TouchableOpacity style={styles.quickAction} onPress={handleCall} disabled={!client.phone}>
                            <View style={[styles.quickActionIcon, !client.phone && styles.quickActionDisabled]}>
                                <Feather name="phone" size={20} color={client.phone ? theme.colors.success : theme.colors.muted} />
                            </View>
                            <Text style={styles.quickActionLabel}>Ligar</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.quickAction} onPress={handleEmail} disabled={!client.email}>
                            <View style={[styles.quickActionIcon, !client.email && styles.quickActionDisabled]}>
                                <Feather name="mail" size={20} color={client.email ? theme.colors.primary : theme.colors.muted} />
                            </View>
                            <Text style={styles.quickActionLabel}>E-mail</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.quickAction}
                            onPress={() => {
                                onClose();
                                navigation.navigate('Tasks', { clientId: client.id });
                            }}
                        >
                            <View style={styles.quickActionIcon}>
                                <MaterialCommunityIcons name="dumbbell" size={20} color="#f59e0b" />
                            </View>
                            <Text style={styles.quickActionLabel}>Tarefas</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.quickAction}
                            onPress={() => {
                                onClose();
                                navigation.navigate('More', { screen: 'Assessments', params: { clientId: client.id } });
                            }}
                        >
                            <View style={styles.quickActionIcon}>
                                <MaterialCommunityIcons name="clipboard-pulse" size={20} color={theme.colors.primary} />
                            </View>
                            <Text style={styles.quickActionLabel}>Avaliações</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={styles.quickAction}
                            onPress={() => {
                                onClose();
                                navigation.navigate('More', { screen: 'ChatDetails', params: { searchQuery: client.name } });
                            }}
                        >
                            <View style={styles.quickActionIcon}>
                                <Feather name="message-circle" size={20} color={theme.colors.foreground} />
                            </View>
                            <Text style={styles.quickActionLabel}>Chat</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.quickAction} onPress={() => setIsEditing(!isEditing)}>
                            <View style={styles.quickActionIcon}>
                                <Feather name="edit-2" size={20} color={theme.colors.muted} />
                            </View>
                            <Text style={styles.quickActionLabel}>Editar</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Form / Details */}
                    {isEditing ? (
                        <View style={styles.form}>
                            <View style={styles.field}>
                                <Text style={styles.label}>Nome</Text>
                                <TextInput
                                    style={styles.input}
                                    value={form.name}
                                    onChangeText={v => setForm(p => ({ ...p, name: v }))}
                                    placeholder="Nome completo"
                                    placeholderTextColor={theme.colors.muted}
                                />
                            </View>
                            <View style={styles.field}>
                                <Text style={styles.label}>E-mail</Text>
                                <TextInput
                                    style={styles.input}
                                    value={form.email}
                                    onChangeText={v => setForm(p => ({ ...p, email: v }))}
                                    placeholder="email@exemplo.com"
                                    placeholderTextColor={theme.colors.muted}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                />
                            </View>
                            <View style={styles.field}>
                                <Text style={styles.label}>Telefone</Text>
                                <TextInput
                                    style={styles.input}
                                    value={form.phone}
                                    onChangeText={v => setForm(p => ({ ...p, phone: v }))}
                                    placeholder="(00) 00000-0000"
                                    placeholderTextColor={theme.colors.muted}
                                    keyboardType="phone-pad"
                                />
                            </View>
                            <View style={styles.field}>
                                <Text style={styles.label}>Observações</Text>
                                <TextInput
                                    style={[styles.input, styles.textarea]}
                                    value={form.notes}
                                    onChangeText={v => setForm(p => ({ ...p, notes: v }))}
                                    placeholder="Notas sobre o cliente..."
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
                            {client.email && (
                                <View style={styles.detailRow}>
                                    <Feather name="mail" size={16} color={theme.colors.muted} />
                                    <Text style={styles.detailText}>{client.email}</Text>
                                </View>
                            )}
                            {client.phone && (
                                <View style={styles.detailRow}>
                                    <Feather name="phone" size={16} color={theme.colors.muted} />
                                    <Text style={styles.detailText}>{client.phone}</Text>
                                </View>
                            )}
                            {client.notes && (
                                <View style={styles.notesBox}>
                                    <Text style={styles.notesLabel}>Observações</Text>
                                    <Text style={styles.notesText}>{client.notes}</Text>
                                </View>
                            )}
                        </View>
                    )}

                    {/* Danger Zone */}
                    <View style={styles.dangerZone}>
                        <Text style={styles.dangerTitle}>Ações</Text>
                        <TouchableOpacity style={styles.dangerBtn} onPress={handleToggleActive}>
                            <Feather name={client.active ? "user-x" : "user-check"} size={18} color={client.active ? '#f59e0b' : theme.colors.success} />
                            <Text style={[styles.dangerBtnText, { color: client.active ? '#f59e0b' : theme.colors.success }]}>
                                {client.active ? 'Desativar cliente' : 'Reativar cliente'}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.dangerBtn} onPress={handleDelete}>
                            <Feather name="trash-2" size={18} color={theme.colors.danger} />
                            <Text style={[styles.dangerBtnText, { color: theme.colors.danger }]}>
                                Excluir cliente
                            </Text>
                        </TouchableOpacity>
                    </View>
                </ScrollView>
            </View>
        </DismissableModal>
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
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
    },
    avatarText: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    name: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 99,
        marginTop: 4,
        alignSelf: 'flex-start',
    },
    statusActive: {
        backgroundColor: theme.colors.success + '20',
    },
    statusInactive: {
        backgroundColor: theme.colors.muted + '20',
    },
    statusText: {
        fontSize: 10,
        fontWeight: '600',
    },
    statusTextActive: {
        color: theme.colors.success,
    },
    statusTextInactive: {
        color: theme.colors.muted,
    },
    content: {
        padding: 16,
    },
    quickActions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 20,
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
    quickActionDisabled: {
        opacity: 0.4,
    },
    quickActionLabel: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    form: {
        gap: 12,
    },
    field: {
        gap: 4,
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
    saveBtn: {
        backgroundColor: theme.colors.primary,
        borderRadius: 12,
        paddingVertical: 14,
        alignItems: 'center',
        marginTop: 8,
    },
    saveBtnText: {
        fontSize: 14,
        fontWeight: '700',
        color: theme.colors.primaryForeground,
    },
    details: {
        gap: 12,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    detailText: {
        fontSize: 14,
        color: theme.colors.foreground,
    },
    notesBox: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 10,
        padding: 12,
        marginTop: 8,
    },
    notesLabel: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 4,
    },
    notesText: {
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
    dangerTitle: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 12,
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

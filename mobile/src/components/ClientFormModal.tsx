import React, { useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    TextInput, Modal, Alert, ActivityIndicator
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type ClientForm = {
    name: string;
    email: string;
    phone: string;
    password: string;
    notes: string;
};

type Props = {
    visible: boolean;
    onClose: () => void;
    onCreated: () => void;
};

const DEFAULT_FORM: ClientForm = {
    name: '',
    email: '',
    phone: '',
    password: '',
    notes: '',
};

export default function ClientFormModal({ visible, onClose, onCreated }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [form, setForm] = useState<ClientForm>(DEFAULT_FORM);
    const [saving, setSaving] = useState(false);

    // Reset form when modal opens
    React.useEffect(() => {
        if (visible) {
            setForm(DEFAULT_FORM);
        }
    }, [visible]);

    const updateField = (key: keyof ClientForm, value: string) => {
        setForm(prev => ({ ...prev, [key]: value }));
    };

    const handleSubmit = async () => {
        if (!form.name.trim()) {
            Alert.alert('Erro', 'Informe o nome do cliente');
            return;
        }
        if (!form.email.trim()) {
            Alert.alert('Erro', 'Informe o e-mail do cliente');
            return;
        }

        setSaving(true);
        try {
            await api.post('/clients', {
                name: form.name.trim(),
                email: form.email.trim(),
                phone: form.phone.trim() || undefined,
                password: form.password || undefined,
                notes: form.notes.trim() || undefined,
            });
            Alert.alert('Sucesso', 'Cliente cadastrado com sucesso!');
            onCreated();
            onClose();
        } catch (error: any) {
            const msg = error.response?.data?.error || error.response?.data?.message || 'Falha ao cadastrar';

            if (error.response?.status === 403) {
                Alert.alert('Limite atingido', 'Você atingiu o limite do plano. Assine o PRO para mais clientes.');
            } else {
                Alert.alert('Erro', msg);
            }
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
                    <Text style={styles.title}>Novo Cliente</Text>
                    <TouchableOpacity onPress={onClose} disabled={saving} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Form Content */}
                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    <Text style={styles.description}>
                        Preencha os dados do novo aluno. O e-mail será usado para login no aplicativo.
                    </Text>

                    {/* Name */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Nome completo *</Text>
                        <TextInput
                            style={styles.input}
                            value={form.name}
                            onChangeText={v => updateField('name', v)}
                            placeholder="Ex: José da Silva"
                            placeholderTextColor={theme.colors.muted}
                            autoCapitalize="words"
                        />
                    </View>

                    {/* Email */}
                    <View style={styles.field}>
                        <Text style={styles.label}>E-mail *</Text>
                        <TextInput
                            style={styles.input}
                            value={form.email}
                            onChangeText={v => updateField('email', v)}
                            placeholder="email@exemplo.com"
                            placeholderTextColor={theme.colors.muted}
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />
                        <Text style={styles.hint}>
                            O cliente usará este e-mail para fazer login no aplicativo.
                        </Text>
                    </View>

                    {/* Phone & Password Row */}
                    <View style={styles.row}>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Telefone</Text>
                            <TextInput
                                style={styles.input}
                                value={form.phone}
                                onChangeText={v => updateField('phone', v)}
                                placeholder="(00) 00000-0000"
                                placeholderTextColor={theme.colors.muted}
                                keyboardType="phone-pad"
                            />
                        </View>
                        <View style={[styles.field, { flex: 1 }]}>
                            <Text style={styles.label}>Senha inicial</Text>
                            <TextInput
                                style={styles.input}
                                value={form.password}
                                onChangeText={v => updateField('password', v)}
                                placeholder="Senha"
                                placeholderTextColor={theme.colors.muted}
                                secureTextEntry
                            />
                        </View>
                    </View>

                    {/* Notes */}
                    <View style={styles.field}>
                        <Text style={styles.label}>Observações (opcional)</Text>
                        <TextInput
                            style={[styles.input, styles.textarea]}
                            value={form.notes}
                            onChangeText={v => updateField('notes', v)}
                            placeholder="Informações sobre rotina, restrições, preferências..."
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
                        disabled={saving || !form.name.trim() || !form.email.trim()}
                    >
                        {saving ? (
                            <ActivityIndicator size="small" color={theme.colors.primaryForeground} />
                        ) : (
                            <Text style={styles.submitBtnText}>Cadastrar Cliente</Text>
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
    content: {
        padding: 16,
    },
    description: {
        fontSize: 13,
        color: theme.colors.muted,
        marginBottom: 20,
        lineHeight: 18,
    },
    field: {
        marginBottom: 16,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 6,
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
    hint: {
        fontSize: 11,
        color: theme.colors.muted,
        marginTop: 4,
    },
    row: {
        flexDirection: 'row',
        gap: 12,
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

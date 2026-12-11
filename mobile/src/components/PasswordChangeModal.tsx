import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    Modal, TextInput, ActivityIndicator, Alert
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import DismissableModal from './DismissableModal';

type Props = {
    visible: boolean;
    onClose: () => void;
    onSuccess?: () => void;
};

export default function PasswordChangeModal({ visible, onClose, onSuccess }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showCurrent, setShowCurrent] = useState(false);
    const [showNew, setShowNew] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    const resetForm = () => {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowCurrent(false);
        setShowNew(false);
        setShowConfirm(false);
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    const validatePassword = (password: string): { ok: boolean; message?: string } => {
        if (password.length < 8) {
            return { ok: false, message: 'A senha deve ter pelo menos 8 caracteres' };
        }
        if (!/[A-Z]/.test(password)) {
            return { ok: false, message: 'A senha deve conter pelo menos uma letra maiúscula' };
        }
        if (!/[a-z]/.test(password)) {
            return { ok: false, message: 'A senha deve conter pelo menos uma letra minúscula' };
        }
        if (!/[0-9]/.test(password)) {
            return { ok: false, message: 'A senha deve conter pelo menos um número' };
        }
        return { ok: true };
    };

    const handleSubmit = async () => {
        if (!currentPassword) {
            Alert.alert('Erro', 'Digite sua senha atual');
            return;
        }
        if (!newPassword) {
            Alert.alert('Erro', 'Digite a nova senha');
            return;
        }
        if (newPassword !== confirmPassword) {
            Alert.alert('Erro', 'As senhas não conferem');
            return;
        }

        const validation = validatePassword(newPassword);
        if (!validation.ok) {
            Alert.alert('Senha fraca', validation.message);
            return;
        }

        setLoading(true);
        try {
            await api.post('/me/password', {
                currentPassword,
                newPassword
            });
            Alert.alert('Sucesso', 'Senha alterada com sucesso!', [
                {
                    text: 'OK', onPress: () => {
                        resetForm();
                        onSuccess?.();
                        onClose();
                    }
                }
            ]);
        } catch (error: any) {
            const message = error.response?.data?.message || 'Falha ao alterar senha';
            Alert.alert('Erro', message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <DismissableModal visible={visible} onClose={handleClose} contentStyle={styles.modal}>
            <View>
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.headerIcon}>
                        <Feather name="lock" size={20} color={theme.colors.primary} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.title}>Alterar Senha</Text>
                        <Text style={styles.subtitle}>Troque sua senha de acesso</Text>
                    </View>
                    <TouchableOpacity onPress={handleClose} accessibilityRole="button" accessibilityLabel="Fechar">
                        <Feather name="x" size={24} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* Form */}
                <View style={styles.content}>
                    {/* Current Password */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Senha Atual</Text>
                        <View style={styles.inputContainer}>
                            <Feather name="lock" size={18} color={theme.colors.muted} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                value={currentPassword}
                                onChangeText={setCurrentPassword}
                                placeholder="Digite sua senha atual"
                                placeholderTextColor={theme.colors.muted}
                                secureTextEntry={!showCurrent}
                                autoCapitalize="none"
                            />
                            <TouchableOpacity onPress={() => setShowCurrent(!showCurrent)} accessibilityRole="button" accessibilityLabel="Alternar visibilidade da senha atual">
                                <Feather name={showCurrent ? "eye-off" : "eye"} size={18} color={theme.colors.muted} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* New Password */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Nova Senha</Text>
                        <View style={styles.inputContainer}>
                            <Feather name="key" size={18} color={theme.colors.muted} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                value={newPassword}
                                onChangeText={setNewPassword}
                                placeholder="Digite a nova senha"
                                placeholderTextColor={theme.colors.muted}
                                secureTextEntry={!showNew}
                                autoCapitalize="none"
                            />
                            <TouchableOpacity onPress={() => setShowNew(!showNew)} accessibilityRole="button" accessibilityLabel="Alternar visibilidade da nova senha">
                                <Feather name={showNew ? "eye-off" : "eye"} size={18} color={theme.colors.muted} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Confirm Password */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Confirmar Nova Senha</Text>
                        <View style={styles.inputContainer}>
                            <Feather name="check-circle" size={18} color={theme.colors.muted} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                                placeholder="Confirme a nova senha"
                                placeholderTextColor={theme.colors.muted}
                                secureTextEntry={!showConfirm}
                                autoCapitalize="none"
                            />
                            <TouchableOpacity onPress={() => setShowConfirm(!showConfirm)} accessibilityRole="button" accessibilityLabel="Alternar visibilidade da confirmação da senha">
                                <Feather name={showConfirm ? "eye-off" : "eye"} size={18} color={theme.colors.muted} />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Password Requirements */}
                    <View style={styles.requirements}>
                        <Text style={styles.requirementsTitle}>Requisitos da senha:</Text>
                        <Text style={styles.requirementItem}>• Mínimo 8 caracteres</Text>
                        <Text style={styles.requirementItem}>• Letra maiúscula (A-Z)</Text>
                        <Text style={styles.requirementItem}>• Letra minúscula (a-z)</Text>
                        <Text style={styles.requirementItem}>• Número (0-9)</Text>
                    </View>
                </View>

                {/* Footer */}
                <View style={styles.footer}>
                    <TouchableOpacity style={styles.cancelBtn} onPress={handleClose}>
                        <Text style={styles.cancelBtnText}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                        onPress={handleSubmit}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator size="small" color={theme.colors.primaryForeground} />
                        ) : (
                            <>
                                <Feather name="check" size={18} color={theme.colors.primaryForeground} />
                                <Text style={styles.submitBtnText}>Alterar Senha</Text>
                            </>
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
        // borderTopLeftRadius: 24, // Handled by DismissableModal
        // borderTopRightRadius: 24,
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
    content: {
        padding: 16,
    },
    inputGroup: {
        marginBottom: 16,
    },
    label: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 8,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        paddingHorizontal: 14,
    },
    inputIcon: {
        marginRight: 10,
    },
    input: {
        flex: 1,
        paddingVertical: 14,
        fontSize: 14,
        color: theme.colors.foreground,
    },
    requirements: {
        backgroundColor: theme.colors.surfaceMuted + '50',
        borderRadius: 10,
        padding: 12,
        marginTop: 8,
    },
    requirementsTitle: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
        marginBottom: 6,
    },
    requirementItem: {
        fontSize: 11,
        color: theme.colors.muted,
        marginBottom: 2,
    },
    footer: {
        flexDirection: 'row',
        gap: 12,
        padding: 16,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
    },
    cancelBtn: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: theme.colors.border,
        alignItems: 'center',
    },
    cancelBtnText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    submitBtn: {
        flex: 2,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: theme.colors.primary,
    },
    submitBtnDisabled: {
        opacity: 0.6,
    },
    submitBtnText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.primaryForeground,
    },
});

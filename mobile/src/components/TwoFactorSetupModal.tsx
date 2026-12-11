// mobile/src/components/TwoFactorSetupModal.tsx
import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, TextInput,
    ActivityIndicator, Alert, Image, Modal, Animated, ScrollView, KeyboardAvoidingView, Platform
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';

type Step = 'idle' | 'setup' | 'verify' | 'enabled' | 'disable';

type Props = {
    visible: boolean;
    isEnabled: boolean;
    onClose: () => void;
    onStatusChange?: () => void;
};

export default function TwoFactorSetupModal({
    visible,
    isEnabled,
    onClose,
    onStatusChange,
}: Props) {
    const { theme } = useTheme();
    const { modalMaxWidth, modalMaxHeight, isSmallPhone } = useResponsive();
    const styles = getStyles(theme);

    const [step, setStep] = useState<Step>(isEnabled ? 'enabled' : 'idle');
    const [qrCode, setQrCode] = useState<string | null>(null);
    const [secret, setSecret] = useState<string | null>(null);
    const [code, setCode] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [copied, setCopied] = useState(false);

    // Reset state when modal opens
    useEffect(() => {
        if (visible) {
            setStep(isEnabled ? 'enabled' : 'idle');
            setCode('');
            setError(null);
            setSuccess(null);
            setCopied(false);
        }
    }, [visible, isEnabled]);

    const startSetup = async () => {
        setError(null);
        setLoading(true);
        try {
            const res = await api.post('/me/2fa/setup');
            const data = res.data?.data || res.data;
            setQrCode(data.qrCode);
            setSecret(data.secret);
            setStep('setup');
        } catch (err: any) {
            setError(err.response?.data?.error || 'Falha ao iniciar configuração');
        } finally {
            setLoading(false);
        }
    };

    const verifyCode = async () => {
        if (code.length !== 6) {
            setError('Código deve ter 6 dígitos');
            return;
        }

        setError(null);
        setLoading(true);
        try {
            await api.post('/me/2fa/verify', { code });
            setSuccess('2FA ativado com sucesso!');
            setStep('enabled');
            setCode('');
            onStatusChange?.();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Código inválido');
        } finally {
            setLoading(false);
        }
    };

    const disable2FA = async () => {
        if (code.length !== 6) {
            setError('Código deve ter 6 dígitos');
            return;
        }

        setError(null);
        setLoading(true);
        try {
            await api.delete('/me/2fa/disable', { data: { code } });
            setSuccess('2FA desativado');
            setStep('idle');
            setCode('');
            setQrCode(null);
            setSecret(null);
            onStatusChange?.();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Código inválido');
        } finally {
            setLoading(false);
        }
    };

    const copySecret = async () => {
        if (secret) {
            setError(null);
            try {
                await Clipboard.setStringAsync(secret);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
            } catch {
                setError('Não foi possível copiar o código. Selecione e copie o texto manualmente.');
            }
        }
    };

    const cancelSetup = () => {
        setStep(isEnabled ? 'enabled' : 'idle');
        setCode('');
        setError(null);
        setQrCode(null);
        setSecret(null);
    };

    const handleClose = () => {
        cancelSetup();
        onClose();
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <View style={[styles.overlay, isSmallPhone && { padding: 12 }]}>
                <View style={[styles.modal, { maxWidth: modalMaxWidth ?? 420, maxHeight: modalMaxHeight }]}>
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.headerLeft}>
                            <View style={styles.iconBox}>
                                <Feather name="shield" size={20} color={theme.colors.primary} />
                            </View>
                            <View>
                                <Text style={styles.title}>Autenticação 2FA</Text>
                                <Text style={styles.subtitle}>Camada extra de segurança</Text>
                            </View>
                        </View>
                        <TouchableOpacity onPress={handleClose} accessibilityRole="button" accessibilityLabel="Fechar">
                            <Feather name="x" size={24} color={theme.colors.foreground} />
                        </TouchableOpacity>
                    </View>

                    {/* Status Badge */}
                    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                    <View style={styles.statusRow}>
                        <View style={[
                            styles.statusBadge,
                            step === 'enabled' ? styles.statusEnabled : styles.statusDisabled
                        ]}>
                            <View style={[
                                styles.statusDot,
                                { backgroundColor: step === 'enabled' ? '#10b981' : '#f59e0b' }
                            ]} />
                            <Text style={[
                                styles.statusText,
                                { color: step === 'enabled' ? '#10b981' : '#f59e0b' }
                            ]}>
                                {step === 'enabled' ? 'Ativado' : 'Desativado'}
                            </Text>
                        </View>
                    </View>

                    {/* Error/Success Messages */}
                    {error && (
                        <View style={styles.errorBox}>
                            <Feather name="alert-triangle" size={16} color={theme.colors.danger} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    )}
                    {success && (
                        <View style={styles.successBox}>
                            <Feather name="check" size={16} color="#10b981" />
                            <Text style={styles.successText}>{success}</Text>
                        </View>
                    )}

                    {/* Content based on step */}
                    <View style={styles.content}>
                        {/* IDLE STATE */}
                        {step === 'idle' && (
                            <>
                                <View style={styles.infoBox}>
                                    <Feather name="smartphone" size={18} color={theme.colors.muted} />
                                    <Text style={styles.infoText}>
                                        Use um app autenticador como Google Authenticator ou Authy para gerar códigos.
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    style={styles.primaryBtn}
                                    onPress={startSetup}
                                    disabled={loading}
                                >
                                    {loading ? (
                                        <ActivityIndicator color="#fff" size="small" />
                                    ) : (
                                        <>
                                            <MaterialCommunityIcons name="qrcode" size={18} color="#fff" />
                                            <Text style={styles.primaryBtnText}>Ativar 2FA</Text>
                                        </>
                                    )}
                                </TouchableOpacity>
                            </>
                        )}

                        {/* SETUP STATE - QR Code */}
                        {step === 'setup' && qrCode && (
                            <>
                                <Text style={styles.instructionText}>
                                    Escaneie o QR code com seu app autenticador:
                                </Text>
                                <View style={styles.qrContainer}>
                                    <Image
                                        source={{ uri: qrCode }}
                                        style={styles.qrImage}
                                        resizeMode="contain"
                                    />
                                </View>

                                {secret && (
                                    <>
                                        <Text style={styles.orText}>Ou insira manualmente:</Text>
                                        <View style={styles.secretBox}>
                                            <Text style={styles.secretText} selectable>
                                                {secret}
                                            </Text>
                                            <TouchableOpacity
                                                onPress={copySecret}
                                                style={styles.copyBtn}
                                                accessibilityRole="button"
                                                accessibilityLabel={copied ? 'Código copiado' : 'Copiar código de configuração'}
                                            >
                                                <Feather
                                                    name={copied ? 'check' : 'copy'}
                                                    size={16}
                                                    color={copied ? '#10b981' : theme.colors.muted}
                                                />
                                            </TouchableOpacity>
                                        </View>
                                    </>
                                )}

                                <Text style={styles.labelText}>Digite o código do app:</Text>
                                <TextInput
                                    style={styles.codeInput}
                                    value={code}
                                    onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                                    keyboardType="number-pad"
                                    placeholder="000000"
                                    placeholderTextColor={theme.colors.muted}
                                    maxLength={6}
                                />

                                <View style={styles.buttonRow}>
                                    <TouchableOpacity style={styles.secondaryBtn} onPress={cancelSetup}>
                                        <Text style={styles.secondaryBtnText}>Cancelar</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.primaryBtn, { flex: 1 }]}
                                        onPress={verifyCode}
                                        disabled={loading || code.length !== 6}
                                    >
                                        {loading ? (
                                            <ActivityIndicator color="#fff" size="small" />
                                        ) : (
                                            <>
                                                <Feather name="check" size={16} color="#fff" />
                                                <Text style={styles.primaryBtnText}>Verificar</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}

                        {/* ENABLED STATE */}
                        {step === 'enabled' && (
                            <>
                                <View style={styles.enabledBox}>
                                    <Feather name="check-circle" size={20} color="#10b981" />
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.enabledTitle}>2FA está ativo</Text>
                                        <Text style={styles.enabledSubtitle}>
                                            Você precisará do código do app ao fazer login.
                                        </Text>
                                    </View>
                                </View>
                                <TouchableOpacity
                                    style={styles.dangerBtn}
                                    onPress={() => setStep('disable')}
                                >
                                    <Feather name="x" size={16} color={theme.colors.danger} />
                                    <Text style={styles.dangerBtnText}>Desativar 2FA</Text>
                                </TouchableOpacity>
                            </>
                        )}

                        {/* DISABLE STATE */}
                        {step === 'disable' && (
                            <>
                                <View style={styles.warningBox}>
                                    <Feather name="alert-triangle" size={20} color="#f59e0b" />
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.warningTitle}>Desativar 2FA?</Text>
                                        <Text style={styles.warningSubtitle}>
                                            Isso tornará sua conta menos segura.
                                        </Text>
                                    </View>
                                </View>

                                <Text style={styles.labelText}>Código de verificação:</Text>
                                <TextInput
                                    style={styles.codeInput}
                                    value={code}
                                    onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                                    keyboardType="number-pad"
                                    placeholder="000000"
                                    placeholderTextColor={theme.colors.muted}
                                    maxLength={6}
                                />

                                <View style={styles.buttonRow}>
                                    <TouchableOpacity
                                        style={styles.secondaryBtn}
                                        onPress={() => { setStep('enabled'); setCode(''); setError(null); }}
                                    >
                                        <Text style={styles.secondaryBtnText}>Cancelar</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.dangerBtnFull, { flex: 1 }]}
                                        onPress={disable2FA}
                                        disabled={loading || code.length !== 6}
                                    >
                                        {loading ? (
                                            <ActivityIndicator color="#fff" size="small" />
                                        ) : (
                                            <>
                                                <Feather name="x" size={16} color="#fff" />
                                                <Text style={styles.dangerBtnFullText}>Desativar</Text>
                                            </>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}
                    </View>
                    </ScrollView>
                </View>
            </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    modal: {
        backgroundColor: theme.colors.surface,
        borderRadius: 24,
        width: '100%',
        maxWidth: 400,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: theme.colors.primary + '15',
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
        marginTop: 2,
    },
    statusRow: {
        paddingHorizontal: 20,
        paddingTop: 16,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        alignSelf: 'flex-start',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
    },
    statusEnabled: {
        backgroundColor: 'rgba(16, 185, 129, 0.15)',
    },
    statusDisabled: {
        backgroundColor: 'rgba(245, 158, 11, 0.15)',
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusText: {
        fontSize: 11,
        fontWeight: '600',
    },
    content: {
        padding: 20,
    },
    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.danger + '15',
        borderWidth: 1,
        borderColor: theme.colors.danger + '30',
        borderRadius: 12,
        padding: 12,
        marginHorizontal: 20,
        marginTop: 12,
    },
    errorText: {
        fontSize: 12,
        color: theme.colors.danger,
        flex: 1,
    },
    successBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(16, 185, 129, 0.15)',
        borderWidth: 1,
        borderColor: 'rgba(16, 185, 129, 0.3)',
        borderRadius: 12,
        padding: 12,
        marginHorizontal: 20,
        marginTop: 12,
    },
    successText: {
        fontSize: 12,
        color: '#10b981',
        flex: 1,
    },
    infoBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
    },
    infoText: {
        fontSize: 13,
        color: theme.colors.muted,
        flex: 1,
        lineHeight: 20,
    },
    primaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: theme.colors.primary,
        borderRadius: 12,
        paddingVertical: 14,
        paddingHorizontal: 20,
    },
    primaryBtnText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    instructionText: {
        fontSize: 13,
        color: theme.colors.muted,
        textAlign: 'center',
        marginBottom: 16,
    },
    qrContainer: {
        alignItems: 'center',
        marginBottom: 16,
    },
    qrImage: {
        width: 180,
        height: 180,
        backgroundColor: '#fff',
        borderRadius: 12,
    },
    orText: {
        fontSize: 12,
        color: theme.colors.muted,
        textAlign: 'center',
        marginBottom: 8,
    },
    secretBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginBottom: 16,
    },
    secretText: {
        flex: 1,
        fontSize: 11,
        fontFamily: 'monospace',
        color: theme.colors.foreground,
    },
    copyBtn: {
        padding: 8,
    },
    labelText: {
        fontSize: 12,
        fontWeight: '500',
        color: theme.colors.foreground,
        marginBottom: 8,
    },
    codeInput: {
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 12,
        paddingVertical: 16,
        paddingHorizontal: 20,
        fontSize: 24,
        fontFamily: 'monospace',
        letterSpacing: 8,
        textAlign: 'center',
        color: theme.colors.foreground,
        borderWidth: 1,
        borderColor: theme.colors.border,
        marginBottom: 16,
    },
    buttonRow: {
        flexDirection: 'row',
        gap: 12,
    },
    secondaryBtn: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 12,
        paddingVertical: 14,
    },
    secondaryBtnText: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.foreground,
    },
    enabledBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(16, 185, 129, 0.2)',
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
    },
    enabledTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#10b981',
    },
    enabledSubtitle: {
        fontSize: 12,
        color: '#10b981',
        opacity: 0.8,
        marginTop: 4,
    },
    dangerBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: theme.colors.danger + '15',
        borderWidth: 1,
        borderColor: theme.colors.danger + '30',
        borderRadius: 12,
        paddingVertical: 14,
    },
    dangerBtnText: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.danger,
    },
    warningBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(245, 158, 11, 0.2)',
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
    },
    warningTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#f59e0b',
    },
    warningSubtitle: {
        fontSize: 12,
        color: '#f59e0b',
        marginTop: 4,
    },
    dangerBtnFull: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: theme.colors.danger,
        borderRadius: 12,
        paddingVertical: 14,
    },
    dangerBtnFullText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
});

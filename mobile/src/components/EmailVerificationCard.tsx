// mobile/src/components/EmailVerificationCard.tsx
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';

type Props = {
    email: string;
    isVerified: boolean;
    onVerificationSent?: () => void;
};

export default function EmailVerificationCard({ email, isVerified, onVerificationSent }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const [sending, setSending] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);

    if (isVerified) {
        return (
            <View style={styles.verifiedCard}>
                <View style={styles.verifiedIconBox}>
                    <Feather name="check-circle" size={18} color="#10b981" />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.verifiedTitle}>Email Verificado</Text>
                    <Text style={styles.verifiedEmail}>{email}</Text>
                </View>
            </View>
        );
    }

    const handleSend = async () => {
        setSending(true);
        setError(null);
        setSuccess(false);

        try {
            await api.post('/me/send-email-verification');
            setSuccess(true);
            onVerificationSent?.();
        } catch (err: any) {
            setError(err.response?.data?.error || 'Não foi possível enviar o email');
        } finally {
            setSending(false);
        }
    };

    return (
        <View style={styles.card}>
            <View style={styles.header}>
                <View style={styles.iconBox}>
                    <Feather name="alert-triangle" size={18} color="#f59e0b" />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Confirme seu email</Text>
                    <Text style={styles.subtitle}>
                        Enviamos um link para <Text style={styles.email}>{email}</Text>
                    </Text>
                </View>
            </View>

            {success && (
                <View style={styles.successBox}>
                    <Feather name="check" size={14} color="#10b981" />
                    <Text style={styles.successText}>Email enviado! Verifique sua caixa de entrada.</Text>
                </View>
            )}

            {error && (
                <View style={styles.errorBox}>
                    <Feather name="x" size={14} color={theme.colors.danger} />
                    <Text style={styles.errorText}>{error}</Text>
                </View>
            )}

            <TouchableOpacity
                style={styles.sendBtn}
                onPress={handleSend}
                disabled={sending}
            >
                {sending ? (
                    <ActivityIndicator size="small" color="#fff" />
                ) : (
                    <>
                        <Feather name="send" size={14} color="#fff" />
                        <Text style={styles.sendBtnText}>Reenviar verificação</Text>
                    </>
                )}
            </TouchableOpacity>
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    card: {
        backgroundColor: 'rgba(245, 158, 11, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(245, 158, 11, 0.2)',
        borderRadius: 16,
        padding: 16,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 12,
    },
    iconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: 'rgba(245, 158, 11, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontSize: 14,
        fontWeight: '600',
        color: '#f59e0b',
    },
    subtitle: {
        fontSize: 12,
        color: '#f59e0b',
        opacity: 0.8,
        marginTop: 2,
    },
    email: {
        fontWeight: '600',
    },
    successBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: 'rgba(16, 185, 129, 0.15)',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        marginBottom: 12,
    },
    successText: {
        fontSize: 12,
        color: '#10b981',
        flex: 1,
    },
    errorBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: theme.colors.danger + '15',
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 8,
        marginBottom: 12,
    },
    errorText: {
        fontSize: 12,
        color: theme.colors.danger,
        flex: 1,
    },
    sendBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: '#f59e0b',
        borderRadius: 12,
        paddingVertical: 12,
    },
    sendBtnText: {
        fontSize: 13,
        fontWeight: '600',
        color: '#fff',
    },
    verifiedCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(16, 185, 129, 0.2)',
        borderRadius: 16,
        padding: 16,
    },
    verifiedIconBox: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: 'rgba(16, 185, 129, 0.2)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    verifiedTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#10b981',
    },
    verifiedEmail: {
        fontSize: 12,
        color: '#10b981',
        opacity: 0.8,
        marginTop: 2,
    },
});

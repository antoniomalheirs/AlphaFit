// mobile/src/screens/ForgotPasswordScreen.tsx
import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TextInput, TouchableOpacity,
    KeyboardAvoidingView, Platform, Alert, ActivityIndicator, ScrollView
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';

import { useNavigation } from '@react-navigation/native';

/**
 * Forgot Password screen
 * Allows users to request a password reset email
 */
export default function ForgotPasswordScreen() {
    const navigation = useNavigation();
    const onBack = () => navigation.goBack();

    const { theme } = useTheme();
    const { formMaxWidth } = useResponsive();
    const styles = getStyles(theme);

    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);

    const handleSubmit = async () => {
        if (!email.trim()) {
            Alert.alert('Erro', 'Digite seu email');
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            Alert.alert('Erro', 'Email inválido');
            return;
        }

        setLoading(true);
        try {
            await api.post('/auth/forgot-password', { email: email.trim() });
            setSent(true);
        } catch (e: any) {
            // Always show success to prevent email enumeration
            setSent(true);
        } finally {
            setLoading(false);
        }
    };

    if (sent) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={[styles.successCard, { width: '100%', maxWidth: formMaxWidth, alignSelf: 'center' }]}>
                    <View style={styles.successIconBox}>
                        <Feather name="mail" size={32} color="#22c55e" />
                    </View>
                    <Text style={styles.successTitle}>Email Enviado!</Text>
                    <Text style={styles.successText}>
                        Se uma conta existir com {email}, você receberá um link para redefinir sua senha.
                    </Text>
                    <TouchableOpacity style={styles.backBtn} onPress={onBack}>
                        <Text style={styles.backBtnText}>Voltar ao Login</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                style={{ flex: 1 }}
            >
                <ScrollView
                    contentContainerStyle={[styles.content, { flexGrow: 1, width: '100%', maxWidth: formMaxWidth, alignSelf: 'center' }]}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                {/* Back Button */}
                <TouchableOpacity style={styles.headerBack} onPress={onBack} accessibilityRole="button" accessibilityLabel="Voltar">
                    <Feather name="arrow-left" size={24} color={theme.colors.foreground} />
                </TouchableOpacity>

                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.iconBox}>
                        <Feather name="key" size={28} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.title}>Esqueci a Senha</Text>
                    <Text style={styles.subtitle}>
                        Digite seu email e enviaremos um link para redefinir sua senha.
                    </Text>
                </View>

                {/* Form */}
                <View style={styles.form}>
                    <Text style={styles.label}>Email</Text>
                    <View style={styles.inputContainer}>
                        <Feather name="mail" size={18} color={theme.colors.muted} />
                        <TextInput
                            style={styles.input}
                            value={email}
                            onChangeText={setEmail}
                            placeholder="seu@email.com"
                            placeholderTextColor={theme.colors.muted}
                            keyboardType="email-address"
                            autoCapitalize="none"
                            autoComplete="email"
                        />
                    </View>

                    <TouchableOpacity
                        style={[styles.submitBtn, loading && { opacity: 0.7 }]}
                        onPress={handleSubmit}
                        disabled={loading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <>
                                <Feather name="send" size={18} color="#fff" />
                                <Text style={styles.submitBtnText}>Enviar Link</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>

                {/* Footer */}
                <View style={styles.footer}>
                    <Text style={styles.footerText}>Lembrou sua senha?</Text>
                    <TouchableOpacity onPress={onBack}>
                        <Text style={styles.footerLink}>Voltar ao Login</Text>
                    </TouchableOpacity>
                </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    content: {
        flex: 1,
        padding: 24,
    },
    headerBack: {
        alignSelf: 'flex-start',
        padding: 8,
        marginBottom: 20,
    },
    header: {
        alignItems: 'center',
        marginBottom: 40,
    },
    iconBox: {
        width: 64,
        height: 64,
        borderRadius: 20,
        backgroundColor: theme.colors.primary + '15',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: theme.colors.foreground,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 14,
        color: theme.colors.muted,
        textAlign: 'center',
        lineHeight: 20,
    },
    form: {
        gap: 16,
    },
    label: {
        fontSize: 13,
        fontWeight: '500',
        color: theme.colors.foreground,
        marginBottom: 6,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: theme.colors.surfaceMuted,
        borderRadius: 14,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    input: {
        flex: 1,
        paddingVertical: 16,
        fontSize: 16,
        color: theme.colors.foreground,
    },
    submitBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        backgroundColor: theme.colors.primary,
        borderRadius: 14,
        paddingVertical: 16,
        marginTop: 8,
    },
    submitBtnText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#fff',
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        marginTop: 'auto',
        paddingVertical: 20,
    },
    footerText: {
        fontSize: 14,
        color: theme.colors.muted,
    },
    footerLink: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.primary,
    },
    successCard: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
    },
    successIconBox: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: 'rgba(34, 197, 94, 0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
    },
    successTitle: {
        fontSize: 24,
        fontWeight: '700',
        color: theme.colors.foreground,
        marginBottom: 12,
    },
    successText: {
        fontSize: 15,
        color: theme.colors.muted,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 32,
    },
    backBtn: {
        backgroundColor: theme.colors.primary,
        paddingHorizontal: 32,
        paddingVertical: 14,
        borderRadius: 14,
    },
    backBtnText: {
        fontSize: 15,
        fontWeight: '600',
        color: '#fff',
    },
});

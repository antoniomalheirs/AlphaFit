// mobile/src/components/NotificationPreferencesCard.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, Linking, AppState } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useTheme } from '../contexts/ThemeContext';
import {
    registerForPushNotificationsDetailed,
    unregisterPushNotifications,
    sendTestNotification,
    type PushRegistrationFailureReason,
} from '../lib/notifications';
import { getPushOptIn, setPushOptIn } from '../lib/pushPreferences';

type Props = {
    userId: string;
    onStatusChange?: (enabled: boolean) => void;
};

export default function NotificationPreferencesCard({ userId, onStatusChange }: Props) {
    const { theme } = useTheme();
    const styles = getStyles(theme);

    const [permission, setPermission] = useState<'undetermined' | 'granted' | 'denied'>('undetermined');
    const [loading, setLoading] = useState(true);
    const [registered, setRegistered] = useState(false);
    const [optedOut, setOptedOut] = useState(false);
    const [failureReason, setFailureReason] = useState<PushRegistrationFailureReason | null>(null);
    const [testing, setTesting] = useState(false);

    const checkPermission = useCallback(async () => {
        try {
            const { status } = await Notifications.getPermissionsAsync();
            setPermission(status);
            const optedIn = await getPushOptIn(userId);
            setOptedOut(optedIn === false);
            if (status === 'granted' && optedIn !== false) {
                const result = await registerForPushNotificationsDetailed(false);
                setRegistered(Boolean(result.token));
                setFailureReason(result.token ? null : (result.reason ?? 'unavailable'));
                if (result.token) await setPushOptIn(userId, true);
            } else {
                setRegistered(false);
                setFailureReason(null);
            }
        } catch {
            setRegistered(false);
            setFailureReason('unavailable');
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        void checkPermission();
        const sub = AppState.addEventListener('change', (state) => {
            if (state === 'active') {
                void checkPermission();
            }
        });
        return () => sub.remove();
    }, [checkPermission]);

    const requestPermission = async () => {
        setLoading(true);
        try {
            const { status } = await Notifications.requestPermissionsAsync();
            setPermission(status);
            onStatusChange?.(status === 'granted');

            if (status === 'granted') {
                await setPushOptIn(userId, true);
                setOptedOut(false);
                const result = await registerForPushNotificationsDetailed(false);
                setRegistered(Boolean(result.token));
                setFailureReason(result.token ? null : (result.reason ?? 'unavailable'));
                if (!result.token) {
                    const detail =
                        result.reason === 'firebase_missing'
                            ? 'Notificações remotas requerem configuração Firebase (google-services.json) neste build Android. Alertas locais continuam disponíveis.'
                            : result.reason === 'network_error'
                                ? 'Sem conexão para registrar este dispositivo no servidor. Tente novamente.'
                                : 'Não foi possível registrar este dispositivo agora. Tente novamente mais tarde.';
                    Alert.alert('Push remoto indisponível', detail);
                }
            } else {
                setRegistered(false);
                setFailureReason('permission_denied');
            }

            if (status !== 'granted') {
                Alert.alert(
                    'Permissão Necessária',
                    'Para receber notificações, ative nas configurações do dispositivo.',
                    [
                        { text: 'Cancelar', style: 'cancel' },
                        { text: 'Abrir Configurações', onPress: () => Linking.openSettings() }
                    ]
                );
            }
        } catch {
            setRegistered(false);
            setFailureReason('unavailable');
        } finally {
            setLoading(false);
        }
    };

    const handleTestNotification = async () => {
        setTesting(true);
        try {
            await sendTestNotification();
            Alert.alert('Notificação enviada', 'Um alerta de teste local foi disparado neste dispositivo.');
        } catch {
            Alert.alert('Erro', 'Não foi possível disparar a notificação de teste.');
        } finally {
            setTesting(false);
        }
    };

    const openSettings = () => {
        Linking.openSettings();
    };

    const disableNotifications = async () => {
        setLoading(true);
        try {
            await setPushOptIn(userId, false);
            setOptedOut(true);
            await unregisterPushNotifications().catch(() => undefined);
            setRegistered(false);
            setFailureReason(null);
            onStatusChange?.(false);
        } catch {
            await setPushOptIn(userId, true).catch(() => undefined);
            setOptedOut(false);
            Alert.alert('Não foi possível desativar', 'Conecte-se à internet e tente novamente para remover este dispositivo do envio de notificações.');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <View style={styles.card}>
                <View style={styles.header}>
                    <View style={styles.iconBox}>
                        <Feather name="bell" size={18} color={theme.colors.primary} />
                    </View>
                    <Text style={styles.title}>Notificações</Text>
                </View>
                <ActivityIndicator color={theme.colors.primary} />
            </View>
        );
    }

    const isEnabled = permission === 'granted' && registered;
    const isDenied = permission === 'denied';
    const isRegistrationBlocked = permission === 'granted' && !registered && !optedOut && failureReason !== null;

    const subtitleText = isEnabled
        ? 'Você receberá alertas de treinos e mensagens'
        : isRegistrationBlocked
            ? failureReason === 'firebase_missing'
                ? 'Permissão concedida, mas push remoto aguarda configuração Firebase neste build'
                : failureReason === 'network_error'
                    ? 'Permissão concedida; conecte-se à internet para sincronizar o dispositivo'
                    : 'Permissão concedida, mas não foi possível registrar este dispositivo'
            : permission === 'granted'
                ? 'Desativadas para esta conta no AlphaFit'
                : isDenied
                    ? 'Ative nas configurações do dispositivo'
                    : 'Ative para receber alertas importantes';

    return (
        <View style={styles.card}>
            <View style={styles.header}>
                <View style={[styles.iconBox, isEnabled && styles.iconBoxEnabled]}>
                    <Feather
                        name={isEnabled ? 'bell' : 'bell-off'}
                        size={18}
                        color={isEnabled ? '#10b981' : theme.colors.muted}
                    />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.title}>Notificações Push</Text>
                    <Text style={styles.subtitle}>{subtitleText}</Text>
                </View>
            </View>

            {isEnabled ? (
                <View style={styles.enabledRow}>
                    <View style={styles.statusBadge}>
                        <View style={styles.statusDot} />
                        <Text style={styles.statusText}>Ativadas</Text>
                    </View>
                    <View style={styles.actionGroup}>
                        <TouchableOpacity
                            onPress={() => void handleTestNotification()}
                            style={styles.settingsBtn}
                            disabled={testing}
                            accessibilityRole="button"
                            accessibilityLabel="Enviar notificação de teste"
                        >
                            <Feather name="send" size={13} color={theme.colors.primary} />
                            <Text style={[styles.settingsBtnText, { color: theme.colors.primary }]}>
                                {testing ? '...' : 'Testar'}
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={openSettings}
                            style={styles.settingsBtn}
                            accessibilityRole="button"
                            accessibilityLabel="Abrir configurações de notificação"
                        >
                            <Feather name="settings" size={14} color={theme.colors.muted} />
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => void disableNotifications()}
                            style={styles.disableBtn}
                            accessibilityRole="button"
                            accessibilityLabel="Desativar notificações"
                        >
                            <Text style={styles.disableBtnText}>Desativar</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            ) : isDenied ? (
                <TouchableOpacity
                    style={styles.settingsOpenBtn}
                    onPress={openSettings}
                    accessibilityRole="button"
                    accessibilityLabel="Abrir configurações do dispositivo"
                >
                    <Feather name="external-link" size={14} color={theme.colors.primary} />
                    <Text style={styles.settingsOpenBtnText}>Abrir Configurações</Text>
                </TouchableOpacity>
            ) : isRegistrationBlocked ? (
                <View style={styles.blockedActions}>
                    <TouchableOpacity
                        style={[styles.enableBtn, { flex: 1 }]}
                        onPress={requestPermission}
                        disabled={loading}
                        accessibilityRole="button"
                        accessibilityLabel="Tentar registrar notificações novamente"
                    >
                        <Feather name="refresh-cw" size={14} color="#fff" />
                        <Text style={styles.enableBtnText}>Tentar novamente</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.testLocalBtn}
                        onPress={() => void handleTestNotification()}
                        disabled={testing}
                        accessibilityRole="button"
                        accessibilityLabel="Testar alerta local"
                    >
                        <Feather name="bell" size={14} color={theme.colors.primary} />
                        <Text style={styles.settingsOpenBtnText}>Testar local</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <TouchableOpacity
                    style={styles.enableBtn}
                    onPress={requestPermission}
                    disabled={loading}
                    accessibilityRole="button"
                    accessibilityLabel="Ativar notificações push"
                >
                    <Feather name="bell" size={14} color="#fff" />
                    <Text style={styles.enableBtnText}>Ativar Notificações</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    card: {
        backgroundColor: theme.colors.surface,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: 16,
        padding: 16,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 16,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: theme.colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconBoxEnabled: {
        backgroundColor: 'rgba(16, 185, 129, 0.15)',
    },
    title: {
        fontSize: 15,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    subtitle: {
        fontSize: 12,
        color: theme.colors.muted,
        marginTop: 2,
        lineHeight: 18,
    },
    enabledRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        flexWrap: 'wrap',
    },
    actionGroup: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    blockedActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    testLocalBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: theme.colors.primary + '15',
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
        borderRadius: 12,
        paddingVertical: 14,
        paddingHorizontal: 14,
    },
    statusBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: 'rgba(16, 185, 129, 0.15)',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
        backgroundColor: '#10b981',
    },
    statusText: {
        fontSize: 12,
        fontWeight: '600',
        color: '#10b981',
    },
    settingsBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: theme.colors.surfaceMuted,
    },
    settingsBtnText: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    disableBtn: {
        paddingHorizontal: 10,
        paddingVertical: 8,
    },
    disableBtnText: {
        fontSize: 12,
        color: theme.colors.danger,
        fontWeight: '600',
    },
    enableBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: theme.colors.primary,
        borderRadius: 12,
        paddingVertical: 14,
    },
    enableBtnText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    settingsOpenBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: theme.colors.primary + '15',
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
        borderRadius: 12,
        paddingVertical: 14,
    },
    settingsOpenBtnText: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.primary,
    },
});

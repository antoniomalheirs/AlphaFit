import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform,
    Switch, Alert, Image, ActivityIndicator, Linking
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useNavigation } from '@react-navigation/native';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader } from '../components/ui';
import InputModal from '../components/InputModal';
import SessionManagerModal from '../components/SessionManagerModal';
import PasswordChangeModal from '../components/PasswordChangeModal';
import TwoFactorSetupModal from '../components/TwoFactorSetupModal';
import EmailVerificationCard from '../components/EmailVerificationCard';
import NotificationPreferencesCard from '../components/NotificationPreferencesCard';
import ProfileHero from '../components/ProfileHero';
import { useHapticFeedback } from '../hooks';

type Props = {
    user: any;
    onLogout: () => void;
    onUserUpdated?: (updates: Record<string, unknown>) => void;
};

export default function ProfileScreen({ user, onLogout, onUserUpdated }: Props) {
    const { theme, isDark, toggleTheme } = useTheme();
    const haptic = useHapticFeedback();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const isProvider = user?.role === 'PROVIDER' || user?.role === 'ADMIN';


    const [uploading, setUploading] = useState(false);
    const [avatarUri, setAvatarUri] = useState(user?.image || null);
    const navigation = useNavigation<any>();

    useEffect(() => {
        setAvatarUri(user?.image || null);
    }, [user?.image]);

    const roleLabels: Record<string, string> = {
        PROVIDER: 'Treinador',
        CLIENT: 'Aluno',
        ADMIN: 'Administrador',
    };

    const roleLabel = roleLabels[user?.role || 'PROVIDER'] || user?.role || 'Usuário';

    const handleLogout = () => {
        haptic.light();
        Alert.alert(
            'Sair da conta',
            'Tem certeza que deseja sair?',
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Sair', style: 'destructive', onPress: onLogout },
            ]
        );
    };

    const handlePickPhoto = async () => {
        let previousAvatar = avatarUri;
        try {
            haptic.light();
            // Android's system photo picker grants access only to the selected image;
            // requesting broad media-library permission first blocks this flow when denied.
            if (Platform.OS !== 'android') {
                const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
                if (status !== 'granted') {
                    Alert.alert('Permissão negada', 'Precisamos de acesso à galeria para mudar a foto.');
                    return;
                }
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.7,
            });

            if (!result.canceled && result.assets[0]) {
                setUploading(true);
                const uri = result.assets[0].uri;

                try {
                    previousAvatar = user?.image || null;
                    setAvatarUri(uri);

                    const { uploadProfileImage } = await import('../lib/upload');
                    const saved = await uploadProfileImage(uri);
                    setAvatarUri(saved.imageUrl);
                    onUserUpdated?.(saved.profile);
                    Alert.alert('Sucesso', 'A foto foi enviada e confirmada no seu perfil.');
                } catch (error: any) {
                    setAvatarUri(previousAvatar);
                    const statusMatch = String(error?.message || '').match(/PROFILE_IMAGE_UPLOAD_HTTP_(\d{3})/);
                    const detail = statusMatch ? ` O servidor respondeu HTTP ${statusMatch[1]}.` : '';
                    Alert.alert(
                        'Foto não salva',
                        `O servidor não confirmou a alteração.${detail} Sua foto anterior foi mantida; tente novamente.`
                    );
                } finally {
                    setUploading(false);
                }
            }
        } catch (error) {
            setUploading(false);
        }
    };

    const [showNameModal, setShowNameModal] = useState(false);
    const [showSessionsModal, setShowSessionsModal] = useState(false);
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [show2FAModal, setShow2FAModal] = useState(false);

    // 🔧 FIX: Track 2FA status locally so it updates when toggled
    const [is2FAEnabled, setIs2FAEnabled] = useState(user?.twoFactorEnabled ?? false);
    const isEmailVerified = user?.emailVerified ?? true;

    // 🔧 FIX: Fetch fresh 2FA status from server (handles case where 2FA was changed on web)
    const fetchFresh2FAStatus = async () => {
        try {
            const res = await api.get('/me');
            const data = res.data?.data || res.data;

            // Debug temporário para ver o que a API retorna
            // Alert.alert('Debug 2FA', `API: ${JSON.stringify(data.twoFactorEnabled)}\nUser: ${user?.twoFactorEnabled}`);

            if (data?.twoFactorEnabled !== undefined) {
                setIs2FAEnabled(data.twoFactorEnabled);
            }
        } catch (err) {
            // Silently fail - will use cached value
        }
    };

    useEffect(() => {
        fetchFresh2FAStatus();
    }, []);

    const handleSaveName = async (newName: string) => {
        setShowNameModal(false);
        if (!newName || newName.trim() === '') return;

        try {
            await api.put('/me', { name: newName.trim() });
            Alert.alert('Sucesso', 'Nome atualizado!', [
                { text: 'OK', onPress: () => { /* Optionally refresh user */ } }
            ]);
        } catch (e: any) {
            Alert.alert('Erro', e.response?.data?.message || 'Falha ao atualizar nome');
        }
    };

    const handleChangeName = () => {
        setShowNameModal(true);
    };

    const handleChangePassword = () => {
        setShowPasswordModal(true);
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader eyebrow="Conta" title="Seu Perfil" />

            <ScrollView
                contentContainerStyle={getScrollContentStyle(true)}
                showsVerticalScrollIndicator={false}
            >
                <View style={{ marginBottom: 24 }}>
                    <ProfileHero
                        name={user?.name || 'Seu Nome'}
                        email={user?.email || 'seu@email.com'}
                        image={avatarUri}
                        role={user?.role || 'CLIENT'}
                        emailVerified={user?.emailVerified ?? false}
                        onEditPhoto={handlePickPhoto}
                    />
                </View>

                {/* Email Verification Warning */}
                {!isEmailVerified && (
                    <View style={{ marginBottom: 16 }}>
                        <EmailVerificationCard
                            email={user?.email || ''}
                            isVerified={isEmailVerified}
                            onVerificationSent={() => Alert.alert('Enviado', 'Verifique seu email')}
                        />
                    </View>
                )}

                {isProvider && (
                    <TouchableOpacity
                        style={styles.subscriptionCard}
                        onPress={() => { haptic.selection(); navigation.navigate('More', { screen: 'Subscription' }); }}
                    >
                        <View style={styles.subLeft}>
                            <View style={[styles.subIcon, { backgroundColor: '#fbbf2420' }]}>
                                <MaterialCommunityIcons name="crown" size={20} color="#fbbf24" />
                            </View>
                            <View>
                                <Text style={styles.subTitle}>{user?.isPro ? 'Plano Pro ativo' : 'Plano e assinatura'}</Text>
                                <Text style={styles.subDesc}>Gerenciar assinatura e planos</Text>
                            </View>
                        </View>
                        <Feather name="chevron-right" size={20} color={theme.colors.muted} />
                    </TouchableOpacity>
                )}

                {/* SETTINGS SECTIONS */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Preferências</Text>

                    {/* Notifications Component */}
                    <View style={{ marginBottom: 16 }}>
                        <NotificationPreferencesCard userId={String(user?.id || '')} />
                    </View>

                    <View style={[styles.settingRow, { borderBottomWidth: 0 }]}>
                        <View style={styles.settingInfo}>
                            <View style={[styles.settingIcon, { backgroundColor: '#8b5cf615' }]}>
                                <Feather name={isDark ? "moon" : "sun"} size={18} color="#8b5cf6" />
                            </View>
                            <View>
                                <Text style={styles.settingLabel}>Modo Escuro</Text>
                                <Text style={styles.settingDesc}>
                                    {isDark ? 'Tema escuro ativado' : 'Tema claro ativado'}
                                </Text>
                            </View>
                        </View>
                        <Switch
                            value={isDark}
                            onValueChange={(val) => { haptic.selection(); toggleTheme(); }}
                            trackColor={{ false: theme.colors.border, true: '#8b5cf660' }}
                            thumbColor={isDark ? '#8b5cf6' : theme.colors.muted}
                        />
                    </View>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Segurança</Text>

                    <TouchableOpacity style={styles.menuItem} onPress={() => { haptic.selection(); handleChangePassword(); }}>
                        <View style={styles.settingInfo}>
                            <View style={[styles.settingIcon, { backgroundColor: '#f59e0b15' }]}>
                                <Feather name="lock" size={18} color="#f59e0b" />
                            </View>
                            <View>
                                <Text style={styles.settingLabel}>Alterar Senha</Text>
                                <Text style={styles.settingDesc}>Atualizar sua senha de acesso</Text>
                            </View>
                        </View>
                        <Feather name="chevron-right" size={18} color={theme.colors.muted} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.menuItem}
                        onPress={() => { haptic.selection(); setShow2FAModal(true); }}
                    >
                        <View style={styles.settingInfo}>
                            <View style={[styles.settingIcon, { backgroundColor: is2FAEnabled ? theme.colors.success + '15' : '#f59e0b15' }]}>
                                <Feather name="shield" size={18} color={is2FAEnabled ? theme.colors.success : '#f59e0b'} />
                            </View>
                            <View>
                                <Text style={styles.settingLabel}>Autenticação 2FA</Text>
                                <Text style={styles.settingDesc}>
                                    {is2FAEnabled ? 'Ativada - Conta protegida' : 'Desativada - Clique para ativar'}
                                </Text>
                            </View>
                        </View>
                        <View style={[
                            styles.statusBadge,
                            { backgroundColor: is2FAEnabled ? theme.colors.success + '15' : '#f59e0b15' }
                        ]}>
                            <Text style={[
                                styles.statusBadgeText,
                                { color: is2FAEnabled ? theme.colors.success : '#f59e0b' }
                            ]}>
                                {is2FAEnabled ? 'ON' : 'OFF'}
                            </Text>
                        </View>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.menuItem} onPress={() => { haptic.selection(); setShowSessionsModal(true); }}>
                        <View style={styles.settingInfo}>
                            <View style={[styles.settingIcon, { backgroundColor: '#8b5cf615' }]}>
                                <Feather name="smartphone" size={18} color="#8b5cf6" />
                            </View>
                            <View>
                                <Text style={styles.settingLabel}>Sessões Ativas</Text>
                                <Text style={styles.settingDesc}>Gerenciar dispositivos logados</Text>
                            </View>
                        </View>
                        <Feather name="chevron-right" size={18} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>Conta</Text>

                    <TouchableOpacity style={styles.menuItem} onPress={() => { haptic.selection(); handleChangeName(); }}>
                        <View style={styles.settingInfo}>
                            <View style={[styles.settingIcon, { backgroundColor: theme.colors.primary + '15' }]}>
                                <Feather name="user" size={18} color={theme.colors.primary} />
                            </View>
                            <View>
                                <Text style={styles.settingLabel}>Editar Perfil</Text>
                                <Text style={styles.settingDesc}>Nome, foto e informações</Text>
                            </View>
                        </View>
                        <Feather name="chevron-right" size={18} color={theme.colors.muted} />
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.menuItem} onPress={() => { haptic.selection(); (navigation as any).navigate('More', { screen: 'Achievements' }); }}>
                        <View style={styles.settingInfo}>
                            <View style={[styles.settingIcon, { backgroundColor: '#06b6d415' }]}>
                                <MaterialCommunityIcons name="trophy-outline" size={18} color="#06b6d4" />
                            </View>
                            <View>
                                <Text style={styles.settingLabel}>Conquistas</Text>
                                <Text style={styles.settingDesc}>Suas medalhas e prêmios</Text>
                            </View>
                        </View>
                        <Feather name="chevron-right" size={18} color={theme.colors.muted} />
                    </TouchableOpacity>
                </View>

                {/* LOGOUT */}
                <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
                    <Feather name="log-out" size={18} color={theme.colors.danger} />
                    <Text style={styles.logoutText}>Sair da conta</Text>
                </TouchableOpacity>

                {/* APP INFO */}
                <View style={styles.appInfo}>
                    <Text style={styles.appInfoText}>AlphaFit v1.0.0</Text>
                    <Text style={styles.appInfoText}>© 2024 Todos os direitos reservados</Text>
                </View>
            </ScrollView >
            <InputModal
                visible={showNameModal}
                title="Alterar Nome"
                placeholder="Seu nome"
                initialValue={user?.name}
                onSave={handleSaveName}
                onCancel={() => setShowNameModal(false)}
            />
            <SessionManagerModal
                visible={showSessionsModal}
                onClose={() => setShowSessionsModal(false)}
            />
            <PasswordChangeModal
                visible={showPasswordModal}
                onClose={() => setShowPasswordModal(false)}
            />
            <TwoFactorSetupModal
                visible={show2FAModal}
                isEnabled={is2FAEnabled}
                onClose={() => setShow2FAModal(false)}
                onStatusChange={() => {
                    // Refetch status to ensure single source of truth
                    fetchFresh2FAStatus();
                }}
            />
        </SafeAreaView >
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    header: {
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
    scrollContent: {
        padding: theme.spacing.m,
        paddingBottom: 100,
    },
    heroCard: {
        backgroundColor: theme.colors.primary + '10',
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.primary + '30',
        padding: theme.spacing.l,
        marginBottom: theme.spacing.l,
    },
    heroContent: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    avatarContainer: {
        position: 'relative',
    },
    avatarImage: {
        width: 72,
        height: 72,
        borderRadius: 16,
        borderWidth: 3,
        borderColor: theme.colors.primary + '30',
    },
    avatarPlaceholder: {
        width: 72,
        height: 72,
        borderRadius: 16,
        backgroundColor: theme.colors.primary + '20',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: theme.colors.primary + '30',
    },
    avatarText: {
        fontSize: 24,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    editAvatarButton: {
        position: 'absolute',
        bottom: -4,
        right: -4,
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: theme.colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    heroInfo: {
        flex: 1,
    },
    heroName: {
        fontSize: 20,
        fontWeight: '700',
        color: theme.colors.foreground,
        marginBottom: 4,
    },
    emailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        marginBottom: 8,
    },
    heroEmail: {
        fontSize: 13,
        color: theme.colors.muted,
    },
    badgesRow: {
        flexDirection: 'row',
        gap: 8,
    },
    roleBadge: {
        backgroundColor: theme.colors.primary + '20',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    roleBadgeText: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    verifiedBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: theme.colors.success + '15',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    verifiedBadgeText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.success,
    },
    section: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
    },
    sectionTitle: {
        fontSize: 12,
        fontWeight: '700',
        color: theme.colors.muted,
        letterSpacing: 0.5,
        marginBottom: 12,
        textTransform: 'uppercase',
    },
    settingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    settingInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        flex: 1,
    },
    settingIcon: {
        width: 40,
        height: 40,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    settingLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    settingDesc: {
        fontSize: 12,
        color: theme.colors.muted,
    },
    menuItem: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
    },
    activeBadge: {
        backgroundColor: theme.colors.success + '20',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 6,
    },
    activeBadgeText: {
        fontSize: 10,
        fontWeight: '600',
        color: theme.colors.success,
    },
    logoutButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: theme.colors.danger + '10',
        borderWidth: 1,
        borderColor: theme.colors.danger + '30',
        borderRadius: theme.borderRadius.lg,
        paddingVertical: 14,
        marginTop: theme.spacing.m,
    },
    logoutText: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.danger,
    },
    appInfo: {
        alignItems: 'center',
        marginTop: theme.spacing.xl,
        gap: 4,
    },
    appInfoText: {
        fontSize: 11,
        color: theme.colors.muted + '80',
    },
    subscriptionCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
        marginBottom: theme.spacing.m,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    subLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    subIcon: {
        width: 40,
        height: 40,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    subTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    subDesc: {
        fontSize: 12,
        color: theme.colors.muted,
        marginTop: 2,
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 8,
    },
    statusBadgeText: {
        fontSize: 10,
        fontWeight: '700',
    },
});

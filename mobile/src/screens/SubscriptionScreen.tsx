import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Linking, ActivityIndicator, AppState } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader } from '../components/ui';
import SubscriptionFAQ from '../components/SubscriptionFAQ';
import SubscriptionHistory from '../components/SubscriptionHistory';
import api from '../lib/api';

type Props = {
    user: any;
    onBack?: () => void;
};

type BillingState = {
    isPro: boolean;
    price: { label: string; periodLabel: string } | null;
    canCheckout: boolean;
    canManage: boolean;
};

export default function SubscriptionScreen({ navigation, user }: any) {
    const { theme } = useTheme();
    const { pageContainerStyle, getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const [activeTab, setActiveTab] = useState<'plans' | 'history' | 'faq'>('plans');
    const [showFAQ, setShowFAQ] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [billing, setBilling] = useState<BillingState | null>(null);
    const [loadingBilling, setLoadingBilling] = useState(true);
    const [openingBilling, setOpeningBilling] = useState(false);
    const isPro = billing?.isPro ?? Boolean(user?.isPro);
    const canContinueBilling = isPro ? Boolean(billing?.canManage) : Boolean(billing?.canCheckout);
    const billingRequestInFlight = useRef(false);

    const loadBilling = useCallback(async () => {
        if (billingRequestInFlight.current) return;
        billingRequestInFlight.current = true;
        setLoadingBilling(true);
        try {
            const response = await api.get('/mobile/subscription');
            setBilling(response.data?.data || response.data);
        } catch {
            setBilling(null);
        } finally {
            billingRequestInFlight.current = false;
            setLoadingBilling(false);
        }
    }, []);

    useEffect(() => {
        void loadBilling();
        const unsubscribe = navigation?.addListener?.('focus', loadBilling);
        const appStateSubscription = AppState.addEventListener('change', state => {
            if (state === 'active') void loadBilling();
        });
        return () => {
            unsubscribe?.();
            appStateSubscription.remove();
        };
    }, [loadBilling, navigation]);

    const features = [
        { icon: 'users', label: 'Alunos Ilimitados', free: false, pro: true },
        { icon: 'video', label: 'Biblioteca de Exercícios', free: true, pro: true },
        { icon: 'bar-chart-2', label: 'Relatórios Avançados', free: false, pro: true },
        { icon: 'message-square', label: 'Chat em Tempo Real', free: false, pro: true },
        { icon: 'award', label: 'Gamificação Completa', free: true, pro: true },
        { icon: 'headphones', label: 'Suporte Prioritário', free: false, pro: true },
    ];

    const openBillingSession = async () => {
        setOpeningBilling(true);
        try {
            const endpoint = isPro ? '/portal_session' : '/checkout_sessions';
            const response = await api.post(endpoint, {});
            const checkoutUrl = response.data?.url || response.data?.data?.url;
            if (typeof checkoutUrl !== 'string' || !checkoutUrl.startsWith('https://')) {
                throw new Error('BILLING_URL_UNAVAILABLE');
            }
            await Linking.openURL(checkoutUrl);
        } catch {
            Alert.alert('Assinatura indisponível', 'Não foi possível abrir o checkout seguro agora. Tente novamente mais tarde.');
        } finally {
            setOpeningBilling(false);
        }
    };

    const handleSubscribe = () => {
        const canContinue = isPro ? billing?.canManage : billing?.canCheckout;
        if (!canContinue) {
            Alert.alert('Assinatura indisponível', 'O serviço de cobrança não está configurado ou disponível neste momento.');
            return;
        }
        Alert.alert(
            isPro ? 'Gerenciar assinatura' : 'Assinar PRO',
            'Você continuará pelo portal seguro de cobrança.',
            [
                { text: 'Cancelar', style: 'cancel' },
                {
                    text: 'Continuar',
                    onPress: () => { void openBillingSession(); },
                }
            ]
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Monetização"
                title="Assinatura"
                onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                bordered
            />

            {/* TABS */}
            <View style={[styles.tabsContainer, pageContainerStyle]}>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'plans' && styles.activeTab]}
                    onPress={() => setActiveTab('plans')}
                >
                    <Text style={[styles.tabText, activeTab === 'plans' && styles.activeTabText]}>Planos</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'history' && styles.activeTab]}
                    onPress={() => setShowHistory(true)}
                >
                    <Text style={[styles.tabText, activeTab === 'history' && styles.activeTabText]}>Histórico</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.tab, activeTab === 'faq' && styles.activeTab]}
                    onPress={() => setShowFAQ(true)}
                >
                    <Text style={[styles.tabText, activeTab === 'faq' && styles.activeTabText]}>FAQ</Text>
                </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={getScrollContentStyle(true)}>
                {activeTab === 'plans' ? (
                    <View style={styles.plansContainer}>
                        {/* FREE PLAN */}
                        <View style={[styles.planCard, styles.freeCard]}>
                            <View style={styles.planHeader}>
                                <View>
                                    <Text style={styles.planName}>Gratuito</Text>
                                    <Text style={styles.planPrice}>R$ 0<Text style={styles.planPeriod}>/mês</Text></Text>
                                </View>
                                {!isPro && (
                                    <View style={styles.currentBadge}>
                                        <Text style={styles.currentBadgeText}>Atual</Text>
                                    </View>
                                )}
                            </View>
                            <View style={styles.divider} />
                            <View style={styles.featuresList}>
                                {features.map((f, i) => (
                                    <View key={i} style={[styles.featureRow, !f.free && styles.featureDisabled]}>
                                        <Feather
                                            name={f.free ? 'check' : 'x'}
                                            size={16}
                                            color={f.free ? theme.colors.success : theme.colors.muted}
                                        />
                                        <Text style={[styles.featureText, !f.free && styles.featureTextDisabled]}>{f.label}</Text>
                                    </View>
                                ))}
                            </View>
                        </View>

                        {/* PRO PLAN */}
                        <View style={[styles.planCard, styles.proCard]}>
                            <View style={styles.proHighlight}>
                                <Text style={styles.proHighlightText}>RECOMENDADO</Text>
                            </View>
                            <View style={styles.planHeader}>
                                <View>
                                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={styles.planName}>PRO Coach</Text>
                                        <MaterialCommunityIcons name="crown" size={20} color="#fbbf24" />
                                    </View>
                                    <Text style={styles.planPrice}>
                                        {loadingBilling ? 'Carregando…' : billing?.price?.label || 'Preço indisponível'}
                                        {billing?.price?.periodLabel ? <Text style={styles.planPeriod}>{billing.price.periodLabel}</Text> : null}
                                    </Text>
                                </View>
                                {isPro && (
                                    <View style={styles.currentBadgePro}>
                                        <Text style={styles.currentBadgeTextPro}>Atual</Text>
                                    </View>
                                )}
                            </View>
                            <Text style={styles.planDesc}>Tudo o que você precisa para escalar seu negócio de consultoria.</Text>
                            {!loadingBilling && !canContinueBilling && (
                                <Text style={styles.billingUnavailable}>
                                    Não foi possível consultar a cobrança. Tente novamente antes de continuar.
                                </Text>
                            )}

                            <TouchableOpacity
                                style={[
                                    styles.subscribeButton,
                                    !canContinueBilling && styles.subscribeButtonUnavailable,
                                    (openingBilling || loadingBilling) && { opacity: 0.65 },
                                ]}
                                onPress={() => canContinueBilling ? handleSubscribe() : void loadBilling()}
                                disabled={openingBilling || loadingBilling}
                                accessibilityRole="button"
                            >
                                {openingBilling ? <ActivityIndicator color="#fff" /> : (
                                    <Text style={[
                                        styles.subscribeButtonText,
                                        !canContinueBilling && styles.subscribeButtonTextUnavailable,
                                    ]}>
                                        {canContinueBilling
                                            ? (isPro ? 'Gerenciar assinatura' : 'Assinar agora')
                                            : 'Tentar novamente'}
                                    </Text>
                                )}
                            </TouchableOpacity>

                            <View style={styles.divider} />
                            <View style={styles.featuresList}>
                                {features.map((f, i) => (
                                    <View key={i} style={styles.featureRow}>
                                        <View style={[styles.checkCircle, { backgroundColor: '#fbbf2420' }]}>
                                            <Feather name="check" size={12} color="#fbbf24" />
                                        </View>
                                        <Text style={styles.featureText}>{f.label}</Text>
                                    </View>
                                ))}
                            </View>
                        </View>
                    </View>
                ) : (
                    <View style={styles.historyContainer}>
                        <View style={styles.emptyState}>
                            <Feather name="clock" size={48} color={theme.colors.muted} />
                            <Text style={styles.emptyTitle}>Sem histórico recente</Text>
                            <Text style={styles.emptyText}>Suas faturas aparecerão aqui.</Text>
                        </View>
                    </View>
                )}
            </ScrollView>

            {/* Modals */}
            <SubscriptionFAQ visible={showFAQ} onClose={() => setShowFAQ(false)} />
            <SubscriptionHistory visible={showHistory} onClose={() => setShowHistory(false)} />
        </SafeAreaView>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: theme.colors.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        paddingBottom: 8,
    },
    backButton: {
        marginRight: 16,
        padding: 8,
        marginLeft: -8,
    },
    eyebrow: {
        fontSize: 10,
        fontWeight: '700',
        color: theme.colors.primary,
        letterSpacing: 1,
        marginBottom: 2,
    },
    title: {
        ...theme.typography.h2,
        color: theme.colors.foreground,
    },
    tabsContainer: {
        flexDirection: 'row',
        paddingHorizontal: 16,
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.border,
        marginTop: 8,
    },
    tab: {
        paddingVertical: 12,
        marginRight: 24,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    activeTab: {
        borderBottomColor: theme.colors.primary,
    },
    tabText: {
        fontSize: 14,
        fontWeight: '500',
        color: theme.colors.muted,
    },
    activeTabText: {
        color: theme.colors.primary,
        fontWeight: '600',
    },
    content: {
        padding: 16,
    },
    plansContainer: {
        gap: 20,
    },
    planCard: {
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: theme.colors.border,
        overflow: 'hidden',
    },
    freeCard: {
        opacity: 0.9,
    },
    proCard: {
        borderColor: '#fbbf24',
        borderWidth: 2,
        backgroundColor: '#fbbf2405',
    },
    proHighlight: {
        position: 'absolute',
        top: 0,
        right: 0,
        backgroundColor: '#fbbf24',
        paddingHorizontal: 12,
        paddingVertical: 4,
        borderBottomLeftRadius: 12,
    },
    proHighlightText: {
        fontSize: 10,
        fontWeight: '700',
        color: '#000',
    },
    planHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 8,
    },
    planName: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
        marginBottom: 4,
    },
    planPrice: {
        fontSize: 20,
        fontWeight: '800',
        color: theme.colors.foreground,
    },
    planPeriod: {
        fontSize: 14,
        fontWeight: '400',
        color: theme.colors.muted,
    },
    planDesc: {
        fontSize: 14,
        color: theme.colors.muted,
        marginBottom: 16,
        lineHeight: 20,
    },
    billingUnavailable: {
        fontSize: 12,
        color: theme.colors.muted,
        lineHeight: 18,
        marginBottom: 10,
    },
    currentBadge: {
        backgroundColor: theme.colors.surfaceMuted,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    currentBadgeText: {
        fontSize: 11,
        fontWeight: '600',
        color: theme.colors.muted,
    },
    currentBadgePro: {
        backgroundColor: '#fbbf2420',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 99,
    },
    currentBadgeTextPro: {
        fontSize: 11,
        fontWeight: '600',
        color: '#fbbf24',
    },
    subscribeButton: {
        backgroundColor: '#fbbf24',
        paddingVertical: 14,
        borderRadius: 12,
        alignItems: 'center',
        marginBottom: 20,
    },
    subscribeButtonUnavailable: {
        backgroundColor: theme.colors.surfaceMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    subscribeButtonText: {
        color: '#000',
        fontWeight: '700',
        fontSize: 15,
    },
    subscribeButtonTextUnavailable: {
        color: theme.colors.muted,
    },
    divider: {
        height: 1,
        backgroundColor: theme.colors.border,
        marginVertical: 16,
    },
    featuresList: {
        gap: 12,
    },
    featureRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    featureDisabled: {
        opacity: 0.5,
    },
    checkCircle: {
        width: 20,
        height: 20,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    featureText: {
        fontSize: 14,
        color: theme.colors.foreground,
    },
    featureTextDisabled: {
        color: theme.colors.muted,
        textDecorationLine: 'line-through',
    },
    historyContainer: {
        paddingTop: 40,
        alignItems: 'center',
    },
    emptyState: {
        alignItems: 'center',
        gap: 12,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: theme.colors.foreground,
        marginTop: 16,
    },
    emptyText: {
        fontSize: 14,
        color: theme.colors.muted,
    },
});

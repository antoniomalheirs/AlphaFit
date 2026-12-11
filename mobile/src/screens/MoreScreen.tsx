import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader } from '../components/ui';

type MenuItem = {
    id: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    screen: string;
    color: string;
};

type Props = {
    user: any;
};

export default function MoreScreen({ user }: Props) {
    const { theme } = useTheme();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const navigation = useNavigation<any>();
    const isProvider = user?.role === 'PROVIDER' || user?.role === 'ADMIN';
    const roleLabel = user?.role === 'ADMIN'
        ? 'Administrador'
        : isProvider
            ? 'Treinador'
            : 'Aluno';

    // Menu items matching web SecondaryNav
    const menuItems: MenuItem[] = [
        {
            id: 'calendar',
            title: 'Calendário',
            description: 'Agendar e visualizar treinos',
            icon: <Feather name="calendar" size={22} color="#8b5cf6" />,
            screen: 'Calendar',
            color: '#8b5cf6',
        },
        {
            id: 'assessments',
            title: 'Avaliações',
            description: 'Avaliações físicas e medidas',
            icon: <MaterialCommunityIcons name="clipboard-check-outline" size={22} color="#f59e0b" />,
            screen: 'Assessments',
            color: '#f59e0b',
        },
        {
            id: 'heatmap',
            title: 'Relatórios',
            description: 'Heatmap de atividades',
            icon: <Feather name="bar-chart-2" size={22} color="#06b6d4" />,
            screen: 'Heatmap',
            color: '#06b6d4',
        },
        {
            id: 'leaderboard',
            title: 'Ranking',
            description: 'Classificação dos alunos',
            icon: <MaterialCommunityIcons name="trophy-outline" size={22} color="#22c55e" />,
            screen: 'Leaderboard',
            color: '#22c55e',
        },
        {
            id: 'achievements',
            title: 'Conquistas',
            description: 'Medalhas e progresso',
            icon: <MaterialCommunityIcons name="medal-outline" size={22} color="#ec4899" />,
            screen: 'Achievements',
            color: '#ec4899',
        },
    ];

    // Add Subscription for providers
    if (isProvider) {
        menuItems.push({
            id: 'subscription',
            title: 'Faturamento',
            description: 'Plano e assinatura',
            icon: <Feather name="credit-card" size={22} color="#10b981" />,
            screen: 'Subscription',
            color: '#10b981',
        });
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader eyebrow="Navegação" title="Mais Opções" />

            <ScrollView contentContainerStyle={getScrollContentStyle(true)} showsVerticalScrollIndicator={false}>
                <View style={styles.grid}>
                    {menuItems.map((item) => (
                        <TouchableOpacity
                            key={item.id}
                            style={styles.menuCard}
                            onPress={() => navigation.navigate(item.screen)}
                        >
                            <View style={[styles.iconBox, { backgroundColor: item.color + '15' }]}>
                                {item.icon}
                            </View>
                            <Text style={styles.menuTitle}>{item.title}</Text>
                            <Text style={styles.menuDesc}>{item.description}</Text>
                            <View style={styles.arrowContainer}>
                                <Feather name="arrow-right" size={16} color={item.color} />
                            </View>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Quick Stats */}
                <View style={styles.infoCard}>
                    <View style={styles.infoRow}>
                        <Feather name="user" size={16} color={theme.colors.primary} />
                        <Text style={styles.infoText}>Logado como: {user?.name}</Text>
                    </View>
                    <View style={styles.infoRow}>
                        <Feather name="shield" size={16} color={theme.colors.muted} />
                        <Text style={styles.infoText}>
                            Tipo: {roleLabel}
                        </Text>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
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
        padding: theme.spacing.l,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    menuCard: {
        width: '47%',
        backgroundColor: theme.colors.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    menuTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginBottom: 4,
    },
    menuDesc: {
        fontSize: 11,
        color: theme.colors.muted,
        marginBottom: 12,
    },
    arrowContainer: {
        position: 'absolute',
        bottom: 12,
        right: 12,
    },
    infoCard: {
        marginTop: 24,
        backgroundColor: theme.colors.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: 16,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8,
    },
    infoText: {
        fontSize: 13,
        color: theme.colors.foreground,
    },
});

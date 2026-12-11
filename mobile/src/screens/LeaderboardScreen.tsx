import React, { useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView,
    ActivityIndicator, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Feather, MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader, LoadingScreenState } from '../components/ui';

type LeaderboardEntry = {
    id: string;
    name: string;
    image?: string;
    currentStreak: number;
    longestStreak: number;
    totalWorkouts: number;
    rank: number;
    isCurrentUser?: boolean;
    // Fields added during mapping for UI
    streak?: number;
    xp?: number;
    level?: number;
    levelTitle?: string;
};

type CurrentUserStats = {
    id: string;
    name: string;
    image?: string;
    currentStreak: number;
    longestStreak: number;
    totalWorkouts: number;
    streakRank: number | string;
    workoutsRank: number | string;
};

export default function LeaderboardScreen() {
    const { theme } = useTheme();
    const navigation = useNavigation<any>();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [myRank, setMyRank] = useState<number | string | null>(null);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const res = await api.get('/leaderboard');
            // Handle API wrapper: { ok: true, data: {...} }
            const data = res.data?.data || res.data;

            // API returns: { streakLeaderboard, workoutsLeaderboard, currentUser }
            // Use streakLeaderboard for the main ranking
            const streakEntries = data.streakLeaderboard || [];
            setEntries(streakEntries.map((e: any) => ({
                ...e,
                streak: e.currentStreak || 0,
                xp: 0, // Not provided by API
                level: 1, // Not provided by API
                levelTitle: 'Iniciante', // Default
            })));

            // Get current user's streak rank
            const currentUser = data.currentUser;
            if (currentUser) {
                setMyRank(currentUser.streakRank);
            }
        } catch (error: any) {
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    const getRankColor = (rank: number): string => {
        if (rank === 1) return '#fbbf24'; // Gold
        if (rank === 2) return '#9ca3af'; // Silver
        if (rank === 3) return '#f97316'; // Bronze
        return theme.colors.muted;
    };

    const getRankIcon = (rank: number) => {
        if (rank === 1) return <MaterialCommunityIcons name="trophy" size={24} color="#fbbf24" />;
        if (rank === 2) return <MaterialCommunityIcons name="medal" size={24} color="#9ca3af" />;
        if (rank === 3) return <MaterialCommunityIcons name="medal-outline" size={24} color="#f97316" />;
        return <Text style={[styles.rankNumber, { color: theme.colors.muted }]}>{rank}</Text>;
    };

    if (loading) {
        return <LoadingScreenState message="Carregando ranking..." />;
    }

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Competição"
                title="Ranking"
                onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                bordered
                rightAction={
                    myRank ? (
                        <View style={styles.myRankBadge}>
                            <Text style={styles.myRankLabel}>Sua posição</Text>
                            <Text style={styles.myRankValue}>#{myRank}</Text>
                        </View>
                    ) : undefined
                }
            />

            <ScrollView
                contentContainerStyle={getScrollContentStyle(true)}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={theme.colors.primary}
                    />
                }
            >
                {/* TOP 3 PODIUM */}
                {entries.length >= 3 && (
                    <View style={styles.podium}>
                        {/* 2nd Place */}
                        <View style={styles.podiumSpot}>
                            <View style={[styles.podiumAvatar, styles.podiumAvatar2nd]}>
                                <Text style={styles.podiumAvatarText}>
                                    {entries[1]?.name?.charAt(0)?.toUpperCase() || '2'}
                                </Text>
                            </View>
                            <MaterialCommunityIcons name="medal" size={20} color="#9ca3af" />
                            <Text style={styles.podiumName} numberOfLines={1}>{entries[1]?.name}</Text>
                            <Text style={styles.podiumStreak}>🔥 {entries[1]?.streak}</Text>
                        </View>

                        {/* 1st Place */}
                        <View style={[styles.podiumSpot, styles.podiumSpot1st]}>
                            <View style={[styles.podiumAvatar, styles.podiumAvatar1st]}>
                                <Text style={styles.podiumAvatarText}>
                                    {entries[0]?.name?.charAt(0)?.toUpperCase() || '1'}
                                </Text>
                            </View>
                            <MaterialCommunityIcons name="trophy" size={28} color="#fbbf24" />
                            <Text style={styles.podiumName} numberOfLines={1}>{entries[0]?.name}</Text>
                            <Text style={styles.podiumStreak}>🔥 {entries[0]?.streak}</Text>
                        </View>

                        {/* 3rd Place */}
                        <View style={styles.podiumSpot}>
                            <View style={[styles.podiumAvatar, styles.podiumAvatar3rd]}>
                                <Text style={styles.podiumAvatarText}>
                                    {entries[2]?.name?.charAt(0)?.toUpperCase() || '3'}
                                </Text>
                            </View>
                            <MaterialCommunityIcons name="medal-outline" size={20} color="#f97316" />
                            <Text style={styles.podiumName} numberOfLines={1}>{entries[2]?.name}</Text>
                            <Text style={styles.podiumStreak}>🔥 {entries[2]?.streak}</Text>
                        </View>
                    </View>
                )}

                {/* RANKINGS LIST */}
                <View style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Classificação Geral</Text>
                    </View>

                    {entries.length === 0 ? (
                        <View style={styles.emptyState}>
                            <MaterialCommunityIcons name="trophy-outline" size={48} color={theme.colors.muted} />
                            <Text style={styles.emptyTitle}>Sem dados ainda</Text>
                            <Text style={styles.emptySubtitle}>Complete treinos para aparecer no ranking</Text>
                        </View>
                    ) : (
                        <View style={styles.rankingList}>
                            {entries.map((entry, index) => {
                                const rank = entry.rank || index + 1;
                                const isTopThree = rank <= 3;

                                return (
                                    <View
                                        key={entry.id}
                                        style={[
                                            styles.rankingCard,
                                            isTopThree && styles.rankingCardTop
                                        ]}
                                    >
                                        {/* Rank */}
                                        <View style={styles.rankCell}>
                                            {getRankIcon(rank)}
                                        </View>

                                        {/* User Info */}
                                        <View style={[styles.userAvatar, { borderColor: getRankColor(rank) }]}>
                                            <Text style={styles.userAvatarText}>
                                                {entry.name?.charAt(0)?.toUpperCase() || '?'}
                                            </Text>
                                        </View>
                                        <View style={styles.userInfo}>
                                            <Text style={styles.userName}>{entry.name}</Text>
                                            <Text style={styles.userLevel}>
                                                Nível {entry.level} • {entry.levelTitle}
                                            </Text>
                                        </View>

                                        {/* Stats */}
                                        <View style={styles.statsCell}>
                                            <View style={styles.statRow}>
                                                <Ionicons name="flame" size={14} color="#f97316" />
                                                <Text style={styles.statText}>{entry.streak}</Text>
                                            </View>
                                            <View style={styles.statRow}>
                                                <Feather name="zap" size={14} color={theme.colors.primary} />
                                                <Text style={styles.statText}>{entry.xp}</Text>
                                            </View>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    )}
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
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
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
    myRankBadge: {
        backgroundColor: theme.colors.primary + '15',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 99,
        alignItems: 'center',
    },
    myRankLabel: {
        fontSize: 9,
        color: theme.colors.muted,
    },
    myRankValue: {
        fontSize: 16,
        fontWeight: 'bold',
        color: theme.colors.primary,
    },
    scrollContent: {
        padding: theme.spacing.m,
        paddingBottom: 100,
    },
    podium: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'flex-end',
        gap: 12,
        marginBottom: theme.spacing.l,
        paddingVertical: 20,
    },
    podiumSpot: {
        alignItems: 'center',
        width: 90,
    },
    podiumSpot1st: {
        marginBottom: 20,
    },
    podiumAvatar: {
        width: 52,
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 8,
        borderWidth: 3,
    },
    podiumAvatar1st: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: '#fbbf2420',
        borderColor: '#fbbf24',
    },
    podiumAvatar2nd: {
        backgroundColor: '#9ca3af20',
        borderColor: '#9ca3af',
    },
    podiumAvatar3rd: {
        backgroundColor: '#f9731620',
        borderColor: '#f97316',
    },
    podiumAvatarText: {
        fontSize: 20,
        fontWeight: 'bold',
        color: theme.colors.foreground,
    },
    podiumName: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginTop: 4,
        textAlign: 'center',
    },
    podiumStreak: {
        fontSize: 11,
        color: theme.colors.muted,
        marginTop: 2,
    },
    section: {
        backgroundColor: theme.colors.surface,
        borderRadius: theme.borderRadius.xl,
        borderWidth: 1,
        borderColor: theme.colors.border,
        padding: theme.spacing.m,
    },
    sectionHeader: {
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    emptyState: {
        alignItems: 'center',
        paddingVertical: 40,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: theme.colors.foreground,
        marginTop: 16,
    },
    emptySubtitle: {
        fontSize: 13,
        color: theme.colors.muted,
        marginTop: 4,
    },
    rankingList: {
        gap: 8,
    },
    rankingCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        backgroundColor: theme.colors.surfaceMuted + '50',
        borderRadius: theme.borderRadius.lg,
        borderWidth: 1,
        borderColor: theme.colors.border,
    },
    rankingCardTop: {
        borderColor: theme.colors.primary + '30',
    },
    rankCell: {
        width: 32,
        alignItems: 'center',
    },
    rankNumber: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    userAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: theme.colors.primary + '20',
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    userAvatarText: {
        fontSize: 16,
        fontWeight: '700',
        color: theme.colors.primary,
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        fontSize: 14,
        fontWeight: '600',
        color: theme.colors.foreground,
    },
    userLevel: {
        fontSize: 11,
        color: theme.colors.muted,
    },
    statsCell: {
        alignItems: 'flex-end',
        gap: 4,
    },
    statRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    statText: {
        fontSize: 12,
        fontWeight: '600',
        color: theme.colors.muted,
    },
});

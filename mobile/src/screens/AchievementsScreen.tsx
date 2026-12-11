import React, { useEffect, useState } from 'react';
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity,
    ActivityIndicator, Dimensions, RefreshControl
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useTheme } from '../contexts/ThemeContext';
import { useResponsive } from '../hooks/useResponsive';
import { ScreenHeader, LoadingScreenState } from '../components/ui';
import { useNavigation } from '@react-navigation/native';
import AchievementDetailModal from '../components/AchievementDetailModal';

type AchievementsData = {
    streak?: {
        current: number;
        longest: number;
        totalWorkouts: number;
        lastTrainingDate: string | null;
        freezesAvailable?: number;
    };
    badges?: Array<{
        type: string;
        info: { name: string; description: string; icon: string };
        earned: boolean;
        earnedAt: string | null;
    }>;
    xp?: {
        xp: number;
        level: number;
        levelTitle: string;
        levelColor: string;
        progress: {
            currentLevelXP: number;
            nextLevelXP: number;
            progressPercent: number;
        };
        nextLevelTitle: string | null;
    };
    stats?: {
        totalBadgesEarned: number;
        totalBadgesAvailable: number;
    };
};

export default function AchievementsScreen() {
    const navigation = useNavigation();
    const { theme } = useTheme();
    const { getScrollContentStyle } = useResponsive();
    const styles = getStyles(theme);
    const [data, setData] = useState<AchievementsData | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedBadge, setSelectedBadge] = useState<any | null>(null);

    const fetchData = async () => {
        try {
            const res = await api.get('/me/achievements');
            // Handle API wrapper: { ok: true, data: {...} }
            const achievements = res.data?.data || res.data;
            setData(achievements);
        } catch (error) {
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const onRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    if (loading) {
        return <LoadingScreenState message="Carregando conquistas..." />;
    }

    // Default Empty State if data is null or empty object
    if (!data) return (
        <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
            <Text style={{ color: theme.colors.muted }}>Não foi possível carregar as conquistas.</Text>
        </SafeAreaView>
    );

    const streak = data.streak || { current: 0, longest: 0, totalWorkouts: 0, freezesAvailable: 0 };
    const freezes = streak.freezesAvailable ?? 0;
    const badges = data.badges || [];
    const stats = data.stats || { totalBadgesEarned: 0, totalBadgesAvailable: 0 };
    const xp = data.xp;

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                eyebrow="Gamificação"
                title="Conquistas"
                onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
                bordered
            />

            <ScrollView
                contentContainerStyle={getScrollContentStyle(true)}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
            >
                {/* XP CARD */}
                {xp && xp.progress ? (
                    <View style={styles.xpSection}>
                        <View style={[styles.xpCard, { borderColor: (xp.levelColor || theme.colors.primary) + '40', backgroundColor: (xp.levelColor || theme.colors.primary) + '10' }]}>
                            {/* Level Circle */}
                            <View style={styles.levelCircleContainer}>
                                <View style={[styles.levelCircle, { borderColor: xp.levelColor || theme.colors.primary }]}>
                                    <Text style={[styles.levelNumber, { color: xp.levelColor || theme.colors.primary }]}>{xp.level}</Text>
                                    <Text style={[styles.levelLabel, { color: xp.levelColor || theme.colors.primary }]}>NÍVEL</Text>
                                </View>
                            </View>

                            {/* Info */}
                            <View style={styles.xpInfo}>
                                <Text style={styles.currentLevelTitle}>{xp.levelTitle || 'Iniciante'}</Text>
                                <View style={styles.progressBarContainer}>
                                    <View style={[styles.progressBarFill, { width: `${xp.progress.progressPercent}%`, backgroundColor: xp.levelColor || theme.colors.primary }]} />
                                </View>
                                <View style={styles.xpValues}>
                                    <Text style={styles.xpValueText}>{xp.progress.currentLevelXP} XP</Text>
                                    <Text style={styles.xpTargetText}>{xp.progress.nextLevelXP} XP</Text>
                                </View>
                                {xp.nextLevelTitle && (
                                    <Text style={styles.nextLevelHint}>Próximo: {xp.nextLevelTitle}</Text>
                                )}
                            </View>
                        </View>
                    </View>
                ) : null}

                {/* STATS GRID */}
                <Text style={styles.sectionHeaderTitle}>Estatísticas</Text>
                <View style={styles.statsGrid}>
                    <View style={[styles.statCard, { backgroundColor: theme.colors.surface }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#f9731615' }]}>
                            <MaterialCommunityIcons name="fire" size={24} color="#f97316" />
                        </View>
                        <View>
                            <Text style={styles.statValue}>{streak.current}</Text>
                            <Text style={styles.statLabel}>Streak Atual</Text>
                        </View>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: theme.colors.surface }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#eab30815' }]}>
                            <MaterialCommunityIcons name="trophy" size={24} color="#eab308" />
                        </View>
                        <View>
                            <Text style={styles.statValue}>{streak.longest}</Text>
                            <Text style={styles.statLabel}>Recorde</Text>
                        </View>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: theme.colors.surface }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#3b82f615' }]}>
                            <MaterialCommunityIcons name="target" size={24} color="#3b82f6" />
                        </View>
                        <View>
                            <Text style={styles.statValue}>{streak.totalWorkouts}</Text>
                            <Text style={styles.statLabel}>Treinos</Text>
                        </View>
                    </View>
                    <View style={[styles.statCard, { backgroundColor: theme.colors.surface }]}>
                        <View style={[styles.statIcon, { backgroundColor: '#06b6d415' }]}>
                            <MaterialCommunityIcons name="snowflake" size={24} color="#06b6d4" />
                        </View>
                        <View>
                            <Text style={styles.statValue}>{freezes}</Text>
                            <Text style={styles.statLabel}>Congelamentos</Text>
                        </View>
                    </View>
                </View>

                {/* BADGES */}
                <View style={styles.badgesHeader}>
                    <Text style={styles.sectionHeaderTitle}>Sua Coleção</Text>
                    <View style={styles.badgeCounter}>
                        <MaterialCommunityIcons name="medal-outline" size={14} color={theme.colors.foreground} />
                        <Text style={styles.badgeCounterText}>
                            {stats.totalBadgesEarned}/{stats.totalBadgesAvailable}
                        </Text>
                    </View>
                </View>

                <View style={styles.badgesGrid}>
                    {badges.map((badge, index) => (
                        <TouchableOpacity
                            key={index}
                            style={[styles.badgeTouchable, !badge.earned && styles.badgeTouchableLocked]}
                            onPress={() => setSelectedBadge(badge)}
                        >
                            <View style={[styles.badgeIconDisplay, !badge.earned && styles.badgeIconDisplayLocked]}>
                                <Text style={styles.badgeEmoji}>{badge.info.icon}</Text>
                                {!badge.earned && (
                                    <View style={styles.lockOverlay}>
                                        <Feather name="lock" size={12} color="#fff" />
                                    </View>
                                )}
                            </View>
                            <Text style={styles.badgeNameText} numberOfLines={2}>{badge.info.name}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

            </ScrollView>

            <AchievementDetailModal
                visible={!!selectedBadge}
                badge={selectedBadge}
                onClose={() => setSelectedBadge(null)}
            />
        </SafeAreaView>
    );
}

const getStyles = (theme: any) => StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.background },
    loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
    header: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: theme.colors.border },
    backButton: { marginRight: 16 },
    eyebrow: { fontSize: 10, fontWeight: '700', color: theme.colors.primary, letterSpacing: 1 },
    title: { fontSize: 20, fontWeight: '700', color: theme.colors.foreground },
    content: { padding: 16, paddingBottom: 40 },

    xpSection: { marginBottom: 24 },
    xpCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 20, padding: 16, gap: 16 },
    levelCircleContainer: { justifyContent: 'center', alignItems: 'center' },
    levelCircle: { width: 64, height: 64, borderRadius: 32, borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background },
    levelNumber: { fontSize: 20, fontWeight: '800' },
    levelLabel: { fontSize: 8, fontWeight: '700' },
    xpInfo: { flex: 1 },
    currentLevelTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.foreground, marginBottom: 8 },
    progressBarContainer: { height: 8, backgroundColor: theme.colors.surfaceMuted, borderRadius: 4, marginBottom: 6, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 4 },
    xpValues: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
    xpValueText: { fontSize: 11, fontWeight: '600', color: theme.colors.foreground },
    xpTargetText: { fontSize: 11, color: theme.colors.muted },
    nextLevelHint: { fontSize: 11, color: theme.colors.muted, fontStyle: 'italic' },

    sectionHeaderTitle: { fontSize: 18, fontWeight: '700', color: theme.colors.foreground, marginBottom: 16 },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 32 },
    statCard: { width: '48%', flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 16, borderWidth: 1, borderColor: theme.colors.border, gap: 10 },
    statIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    statValue: { fontSize: 18, fontWeight: '800', color: theme.colors.foreground },
    statLabel: { fontSize: 11, color: theme.colors.muted, fontWeight: '500' },

    badgesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    badgeCounter: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: theme.colors.surfaceMuted },
    badgeCounterText: { fontSize: 12, fontWeight: '700', color: theme.colors.foreground },

    badgesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    badgeTouchable: { width: '31%', alignItems: 'center', marginBottom: 12 },
    badgeTouchableLocked: { opacity: 0.6 },
    badgeIconDisplay: { width: 64, height: 64, borderRadius: 32, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 8, borderWidth: 1, borderColor: theme.colors.border, shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 2 },
    badgeIconDisplayLocked: { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border, shadowOpacity: 0 },
    badgeEmoji: { fontSize: 32 },
    lockOverlay: { position: 'absolute', bottom: 0, right: 0, backgroundColor: theme.colors.muted, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.colors.surface },
    badgeNameText: { fontSize: 11, fontWeight: '600', color: theme.colors.foreground, textAlign: 'center' },
});

// src/app/(protected)/conquistas/AchievementsClient.tsx
// Client component for achievements page with offline support

"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { Flame, Trophy, Target, Medal, WifiOff, Snowflake, Gift } from "lucide-react";
import { BadgeDisplay } from "@/components/BadgeDisplay";
import { LevelBadge, XPProgressBar } from "@/components/GamificationComponents";
import { ActivityCalendar } from "@/components/ActivityCalendar";
import { MuscleGroupStats } from "@/components/MuscleGroupStats";
import { BadgeProgress } from "@/components/BadgeProgress";
const DailyBonusModal = dynamic(
    () => import("@/components/DailyBonusModal").then((m) => m.DailyBonusModal),
    { ssr: false }
);
import { apiGet } from "@/lib/apiClient";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";
import { syncAchievementsToOffline, getOfflineAchievements, type OfflineAchievements } from "@/lib/offlineStore";
import { ErrorState } from "@/components/states/AsyncStates";

type MuscleStatData = {
    count: number;
    threshold: number;
    label: string;
    emoji: string;
    color: string;
    badgeEarned: boolean;
};

type BadgeProgressItem = {
    type: string;
    info: { name: string; description: string; icon: string };
    current: number;
    target: number;
    percent: number;
    progressType: "streak" | "workouts" | "muscle" | "time" | "unknown";
};

type ActivityDay = {
    date: string;
    workoutCount: number;
    trainingTypes?: string[];
};

type AchievementsData = {
    streak: {
        current: number;
        longest: number;
        totalWorkouts: number;
        lastTrainingDate: string | null;
        freezesAvailable?: number;
    };
    freezes?: {
        available: number;
        lastUsedAt: string | null;
    };
    badges: Array<{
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
            progressXP: number;
            progressPercent: number;
        };
        nextLevelTitle: string | null;
    };
    muscleStats?: Record<string, MuscleStatData>;
    activityDays?: ActivityDay[];
    badgeProgress?: BadgeProgressItem[];
    stats: {
        totalBadgesEarned: number;
        totalBadgesAvailable: number;
    };
};

const DEFAULT_DATA: AchievementsData = {
    streak: { current: 0, longest: 0, totalWorkouts: 0, lastTrainingDate: null },
    badges: [],
    stats: { totalBadgesEarned: 0, totalBadgesAvailable: 0 },
};

export function AchievementsClient() {
    const [showDailyBonus, setShowDailyBonus] = useState(false);
    const [dailyBonusCanClaim, setDailyBonusCanClaim] = useState<boolean | null>(null);

    // Check daily bonus status
    useEffect(() => {
        async function checkDailyBonus() {
            try {
                const res = await fetch("/api/me/daily-bonus", { credentials: "include" });
                if (res.ok) {
                    const data = await res.json();
                    setDailyBonusCanClaim(data.canClaim);
                }
            } catch (e) {
                console.error("[DailyBonus] Failed to check status:", e);
            }
        }
        checkDailyBonus();
    }, []);

    const {
        data,
        hasData,
        loading,
        error,
        isOffline,
        isStale,
        refresh,
    } = useOfflineAwareData<AchievementsData, OfflineAchievements | null>({
        key: ["achievements"],
        fetcher: async () => {
            const result = await apiGet<AchievementsData>("/api/me/achievements");
            // Sync to offline storage when successfully fetched
            await syncAchievementsToOffline(result);
            return result;
        },
        offlineFetcher: getOfflineAchievements,
        defaultValue: DEFAULT_DATA,
        transformOffline: (offline) => {
            if (!offline) return DEFAULT_DATA;
            return {
                streak: offline.streak,
                badges: offline.badges,
                xp: offline.xp ?? undefined,
                stats: offline.stats,
            };
        },
    });

    // Handle bonus claimed - refresh status
    const handleBonusClaimed = () => {
        setDailyBonusCanClaim(false);
    };

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[...Array(4)].map((_, i) => (
                        <div key={i} className="h-24 rounded-2xl bg-surface-muted animate-pulse" />
                    ))}
                </div>
                <div className="h-48 rounded-2xl bg-surface-muted animate-pulse" />
            </div>
        );
    }

    if (error && !hasData) {
        return (
            <ErrorState
                title="Erro ao carregar conquistas"
                description="Não foi possível carregar seus dados de conquistas."
                onRetry={() => void refresh()}
            />
        );
    }

    const freezesAvailable = data.freezes?.available ?? data.streak.freezesAvailable ?? 0;

    // Determine card style based on whether bonus can be claimed
    const bonusAlreadyClaimed = dailyBonusCanClaim === false;

    return (
        <div className="space-y-6">
            {/* Offline/Stale indicator */}
            {isStale && (
                <motion.div
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-700 dark:text-yellow-400 text-sm"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                >
                    <WifiOff className="h-4 w-4" />
                    <span>{isOffline ? "Modo offline - dados salvos" : "Carregando dados atualizados..."}</span>
                </motion.div>
            )}

            {/* Daily Bonus Modal */}
            {showDailyBonus && (
                <DailyBonusModal
                    onClose={() => setShowDailyBonus(false)}
                    onClaimed={handleBonusClaimed}
                />
            )}

            {/* Daily Bonus Button - Different state when claimed */}
            <motion.button
                type="button"
                onClick={() => setShowDailyBonus(true)}
                className={cn(
                    "flex min-h-16 w-full items-center justify-between rounded-2xl border p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                    bonusAlreadyClaimed
                        ? "border-green-500/30 bg-gradient-to-r from-green-500/10 to-emerald-500/10 hover:from-green-500/15 hover:to-emerald-500/15"
                        : "border-yellow-500/30 bg-gradient-to-r from-yellow-500/10 to-orange-500/10 hover:from-yellow-500/20 hover:to-orange-500/20"
                )}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 }}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
            >
                <div className="flex items-center gap-3">
                    <div className={cn(
                        "flex items-center justify-center w-12 h-12 rounded-xl text-white",
                        bonusAlreadyClaimed
                            ? "bg-gradient-to-br from-green-500 to-emerald-500"
                            : "bg-gradient-to-br from-yellow-500 to-orange-500"
                    )}>
                        <Gift className="h-6 w-6" />
                    </div>
                    <div className="text-left">
                        <p className="font-semibold text-foreground">
                            {bonusAlreadyClaimed ? "Bônus Coletado! ✓" : "Bônus Diário"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {bonusAlreadyClaimed
                                ? "Próximo bônus disponível amanhã."
                                : "Colete XP grátis todo dia!"}
                        </p>
                    </div>
                </div>
                <div className="text-right">
                    <span className={cn(
                        "text-sm font-medium",
                        bonusAlreadyClaimed
                            ? "text-green-600 dark:text-green-400"
                            : "text-yellow-600 dark:text-yellow-400"
                    )}>
                        {bonusAlreadyClaimed ? "Ver progresso →" : "Coletar →"}
                    </span>
                </div>
            </motion.button>

            {/* XP and Level Section */}
            {data.xp && (
                <motion.div
                    className="relative overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-sm"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.05 }}
                >
                    {/* Background Glow */}
                    <div
                        className="absolute -top-20 -right-20 h-64 w-64 rounded-full opacity-10 blur-3xl"
                        style={{ backgroundColor: data.xp.levelColor }}
                    />

                    <div className="relative z-10 flex flex-col sm:flex-row items-center gap-6">
                        <div className="flex flex-col items-center">
                            <LevelBadge
                                level={data.xp.level}
                                size="lg"
                                color={data.xp.levelColor}
                                className="mb-2"
                            />
                            <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                                Nível {data.xp.level}
                            </span>
                        </div>

                        <div className="flex-1 w-full text-center sm:text-left space-y-2">
                            <div>
                                <h2 className="text-2xl font-bold text-foreground" style={{ color: data.xp.levelColor }}>
                                    {data.xp.levelTitle}
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    {data.xp.nextLevelTitle
                                        ? `Próximo: ${data.xp.nextLevelTitle}`
                                        : "Nível Máximo Alcançado!"}
                                </p>
                            </div>

                            <XPProgressBar
                                currentXP={data.xp.xp}
                                nextLevelXP={data.xp.progress.nextLevelXP}
                                currentLevelXP={data.xp.progress.currentLevelXP}
                                progressPercent={data.xp.progress.progressPercent}
                                level={data.xp.level}
                                color={data.xp.levelColor}
                            />
                        </div>
                    </div>
                </motion.div>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {/* Current Streak */}
                <motion.div
                    className="rounded-2xl border border-orange-500/20 bg-gradient-to-br from-orange-500/10 to-orange-500/5 p-4 text-center"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                >
                    <Flame className="h-6 w-6 text-orange-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-orange-500">{data.streak.current}</p>
                    <p className="text-sm text-muted-foreground">Dias de treino consecutivos</p>
                </motion.div>

                {/* Longest Streak */}
                <motion.div
                    className="rounded-2xl border border-yellow-500/20 bg-gradient-to-br from-yellow-500/10 to-yellow-500/5 p-4 text-center"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                >
                    <Trophy className="h-6 w-6 text-yellow-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-yellow-500">{data.streak.longest}</p>
                    <p className="text-sm text-muted-foreground">Maior sequência de treinos</p>
                </motion.div>

                {/* Total Workouts */}
                <motion.div
                    className="rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 to-primary/5 p-4 text-center"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                >
                    <Target className="h-6 w-6 text-primary mx-auto mb-2" />
                    <p className="text-2xl font-bold text-primary">{data.streak.totalWorkouts}</p>
                    <p className="text-sm text-muted-foreground">Treinos concluídos</p>
                </motion.div>

                {/* Badges Earned */}
                <motion.div
                    className="rounded-2xl border border-purple-500/20 bg-gradient-to-br from-purple-500/10 to-purple-500/5 p-4 text-center"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.25 }}
                >
                    <Medal className="h-6 w-6 text-purple-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-purple-500">
                        {data.stats.totalBadgesEarned}/{data.stats.totalBadgesAvailable}
                    </p>
                    <p className="text-sm text-muted-foreground">Conquistas</p>
                </motion.div>

                {/* Streak Freezes */}
                <motion.div
                    className="rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 to-cyan-500/5 p-4 text-center"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                >
                    <Snowflake className="h-6 w-6 text-cyan-500 mx-auto mb-2" />
                    <p className="text-2xl font-bold text-cyan-500">{freezesAvailable}</p>
                    <p className="text-sm text-muted-foreground">Proteções de sequência</p>
                </motion.div>
            </div>

            {/* Activity Calendar */}
            {data.activityDays && data.activityDays.length > 0 && (
                <ActivityCalendar activityDays={data.activityDays} />
            )}

            {/* Muscle Group Stats */}
            {data.muscleStats && (
                <MuscleGroupStats stats={data.muscleStats} />
            )}

            {/* Badge Progress */}
            {data.badgeProgress && data.badgeProgress.length > 0 && (
                <BadgeProgress badges={data.badgeProgress} />
            )}

            {/* Badges Section */}
            <motion.div
                className="rounded-2xl border border-border-subtle bg-surface p-6 space-y-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.45 }}
            >
                <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-foreground flex items-center gap-2">
                        <Trophy className="h-5 w-5 text-yellow-500" />
                        Coleção de Badges
                    </h3>
                </div>

                <BadgeDisplay
                    badges={data.badges.map(b => ({
                        ...b,
                        type: b.type as import("@/generated/prisma/client").BadgeType,
                        earnedAt: b.earnedAt ? new Date(b.earnedAt) : null,
                    }))}
                    showLocked={true}
                    size="lg"
                />
            </motion.div>

            {/* Leaderboard Link */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
            >
                <Link
                    href="/leaderboard"
                    className="flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 to-primary/5 p-4 font-medium text-primary transition-all hover:from-primary/20 hover:to-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                    <Trophy className="h-5 w-5" />
                    Ver Ranking Completo
                </Link>
            </motion.div>
        </div>
    );
}

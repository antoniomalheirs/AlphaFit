// src/app/(protected)/leaderboard/LeaderboardClient.tsx
// Client component for leaderboard page with offline support

"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Flame, Trophy, Medal, Crown, ArrowLeft, WifiOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { apiGet } from "@/lib/apiClient";
import { cn } from "@/lib/utils";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";
import { syncLeaderboardToOffline, getOfflineLeaderboard, type OfflineLeaderboard } from "@/lib/offlineStore";
import { ErrorState } from "@/components/states/AsyncStates";

type LeaderboardUser = {
    rank: number;
    id: string;
    name: string | null;
    image: string | null;
    currentStreak: number;
    longestStreak: number;
    totalWorkouts: number;
    isCurrentUser: boolean;
};

type LeaderboardData = {
    streakLeaderboard: LeaderboardUser[];
    workoutsLeaderboard: LeaderboardUser[];
    currentUser: {
        id: string;
        name: string | null;
        image: string | null;
        currentStreak: number;
        longestStreak: number;
        totalWorkouts: number;
        streakRank: number | string;
        workoutsRank: number | string;
    };
};

const DEFAULT_DATA: LeaderboardData = {
    streakLeaderboard: [],
    workoutsLeaderboard: [],
    currentUser: {
        id: "",
        name: null,
        image: null,
        currentStreak: 0,
        longestStreak: 0,
        totalWorkouts: 0,
        streakRank: "-",
        workoutsRank: "-",
    },
};

function RankIcon({ rank }: { rank: number }) {
    if (rank === 1) return <Crown className="h-5 w-5 text-yellow-500" />;
    if (rank === 2) return <Medal className="h-5 w-5 text-gray-400" />;
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />;
    return <span className="text-sm font-bold text-muted-foreground">{rank}</span>;
}

function LeaderboardEntry({ user, type }: { user: LeaderboardUser; type: "streak" | "workouts" }) {
    const hasImage = !!user.image && user.image.trim().length > 0;
    const displayName = user.name || "Usuário";
    const value = type === "streak" ? user.currentStreak : user.totalWorkouts;

    return (
        <motion.li
            aria-current={user.isCurrentUser ? "true" : undefined}
            className={cn(
                "flex items-center gap-3 rounded-xl border p-3 transition-all",
                user.isCurrentUser
                    ? "border-primary/40 bg-primary/10"
                    : "border-border-subtle bg-surface-muted/50 hover:bg-surface-muted"
            )}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: user.rank * 0.05 }}
        >
            {/* Rank */}
            <div className="flex h-8 w-8 items-center justify-center">
                <RankIcon rank={user.rank} />
            </div>

            {/* Avatar */}
            <div className="relative h-10 w-10 overflow-hidden rounded-full border-2 border-border-subtle bg-surface-muted">
                {hasImage ? (
                    <Image
                        src={user.image!}
                        alt=""
                        width={40}
                        height={40}
                        className="h-full w-full object-cover"
                    />
                ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-bold text-muted-foreground">
                        {displayName.slice(0, 2).toUpperCase()}
                    </div>
                )}
            </div>

            {/* Name */}
            <div className="flex-1 min-w-0">
                <p className={cn(
                    "text-sm font-medium truncate",
                    user.isCurrentUser ? "text-primary" : "text-foreground"
                )}>
                    {displayName}
                    {user.isCurrentUser && <span className="ml-1 text-xs">(você)</span>}
                </p>
            </div>

            {/* Value */}
            <div className="flex items-center gap-1">
                {type === "streak" ? (
                    <Flame aria-hidden="true" className="h-4 w-4 text-orange-500" />
                ) : (
                    <Trophy aria-hidden="true" className="h-4 w-4 text-primary" />
                )}
                <span className={cn(
                    "text-sm font-bold",
                    type === "streak" ? "text-orange-500" : "text-primary"
                )}>
                    {value} <span className="sr-only">{type === "streak" ? "dias consecutivos" : "treinos"}</span>
                </span>
            </div>
        </motion.li>
    );
}

export function LeaderboardClient() {
    const [activeTab, setActiveTab] = useState<"streak" | "workouts">("streak");

    const {
        data,
        hasData,
        loading,
        error,
        isOffline,
        isStale,
        refresh,
    } = useOfflineAwareData<LeaderboardData, OfflineLeaderboard | null>({
        key: ["leaderboard"],
        fetcher: async () => {
            const result = await apiGet<LeaderboardData>("/api/leaderboard");
            // Sync to offline storage when successfully fetched
            await syncLeaderboardToOffline({
                streakRanking: result.streakLeaderboard.map(u => ({
                    rank: u.rank,
                    userId: u.id,
                    name: u.name || "Usuário",
                    image: u.image,
                    value: u.currentStreak,
                    isCurrentUser: u.isCurrentUser,
                })),
                workoutRanking: result.workoutsLeaderboard.map(u => ({
                    rank: u.rank,
                    userId: u.id,
                    name: u.name || "Usuário",
                    image: u.image,
                    value: u.totalWorkouts,
                    isCurrentUser: u.isCurrentUser,
                })),
                currentUserStreakRank: typeof result.currentUser.streakRank === "number" ? result.currentUser.streakRank : null,
                currentUserWorkoutRank: typeof result.currentUser.workoutsRank === "number" ? result.currentUser.workoutsRank : null,
            });
            return result;
        },
        offlineFetcher: getOfflineLeaderboard,
        defaultValue: DEFAULT_DATA,
        transformOffline: (offline) => {
            if (!offline) return DEFAULT_DATA;
            // Transform offline format back to component format
            const streakLeaderboard: LeaderboardUser[] = offline.streakRanking.map(r => ({
                rank: r.rank,
                id: r.userId,
                name: r.name,
                image: r.image,
                currentStreak: r.value,
                longestStreak: 0,
                totalWorkouts: 0,
                isCurrentUser: r.isCurrentUser,
            }));
            const workoutsLeaderboard: LeaderboardUser[] = offline.workoutRanking.map(r => ({
                rank: r.rank,
                id: r.userId,
                name: r.name,
                image: r.image,
                currentStreak: 0,
                longestStreak: 0,
                totalWorkouts: r.value,
                isCurrentUser: r.isCurrentUser,
            }));
            const currentStreakUser = offline.streakRanking.find(r => r.isCurrentUser);
            const currentWorkoutUser = offline.workoutRanking.find(r => r.isCurrentUser);
            return {
                streakLeaderboard,
                workoutsLeaderboard,
                currentUser: {
                    id: currentStreakUser?.userId || currentWorkoutUser?.userId || "",
                    name: currentStreakUser?.name || currentWorkoutUser?.name || null,
                    image: currentStreakUser?.image || currentWorkoutUser?.image || null,
                    currentStreak: currentStreakUser?.value || 0,
                    longestStreak: 0,
                    totalWorkouts: currentWorkoutUser?.value || 0,
                    streakRank: offline.currentUserStreakRank || "-",
                    workoutsRank: offline.currentUserWorkoutRank || "-",
                },
            };
        },
    });

    if (loading) {
        return (
            <div className="space-y-4">
                <div role="status" className="space-y-4">
                    <span className="sr-only">Carregando ranking</span>
                    {[...Array(5)].map((_, i) => (
                        <div key={i} aria-hidden="true" className="h-16 rounded-xl bg-surface-muted animate-pulse" />
                    ))}
                </div>
            </div>
        );
    }

    if (error && !hasData) {
        return (
            <ErrorState
                title="Erro ao carregar ranking"
                description="Não foi possível carregar os dados do ranking."
                onRetry={() => void refresh()}
            />
        );
    }

    const leaderboard = activeTab === "streak" ? data.streakLeaderboard : data.workoutsLeaderboard;
    const userRank = activeTab === "streak" ? data.currentUser.streakRank : data.currentUser.workoutsRank;
    const currentUserIsListed = leaderboard.some((user) => user.isCurrentUser);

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

            {/* Back link */}
            <Link
                href="/profile"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
                <ArrowLeft className="h-4 w-4" />
                Voltar para Perfil
            </Link>

            {/* Your Position */}
            {!currentUserIsListed && <motion.div
                className="rounded-2xl border border-primary/30 bg-gradient-to-r from-primary/10 to-primary/5 p-4"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <p className="mb-1 text-sm text-muted-foreground">Sua posição no ranking de {activeTab === "streak" ? "dias consecutivos de treino" : "treinos concluídos"}</p>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 min-w-10 items-center justify-center rounded-full bg-primary/20 px-2 font-bold text-primary">
                            <span className="sr-only">{typeof userRank === "number" ? `Posição ${userRank}` : "Posição ainda não definida"}</span>
                            {userRank === "-" ? "—" : userRank}
                        </div>
                        <div>
                            <p className="font-medium text-foreground">{data.currentUser.name || "Você"}</p>
                            <p aria-live="polite" className="text-xs text-muted-foreground">
                                {activeTab === "streak"
                                    ? `🔥 ${data.currentUser.currentStreak} dias consecutivos`
                                    : `💪 ${data.currentUser.totalWorkouts} treinos`}
                            </p>
                        </div>
                    </div>
                </div>
            </motion.div>}

            {/* Tab Switcher */}
            <div role="group" aria-label="Tipo de ranking" className="flex gap-2 rounded-xl bg-surface-muted p-1">
                <button
                    type="button"
                    onClick={() => setActiveTab("streak")}
                    aria-pressed={activeTab === "streak"}
                    className={cn(
                        "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        activeTab === "streak"
                            ? "bg-surface text-orange-500 shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    <Flame className="h-4 w-4" />
                    Sequência
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab("workouts")}
                    aria-pressed={activeTab === "workouts"}
                    className={cn(
                        "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        activeTab === "workouts"
                            ? "bg-surface text-primary shadow-sm"
                            : "text-muted-foreground hover:text-foreground"
                    )}
                >
                    <Trophy className="h-4 w-4" />
                    Por Treinos
                </button>
            </div>

            <p className="text-sm text-muted-foreground">
                {activeTab === "streak"
                    ? "Compare quantos dias seguidos cada pessoa manteve a sequência de treinos."
                    : "Compare o total de treinos concluídos por cada pessoa."}
            </p>

            {/* Leaderboard List */}
            <ol aria-label={`Ranking por ${activeTab === "streak" ? "dias consecutivos" : "treinos"}`} className="space-y-2">
                {leaderboard.length === 0 ? (
                    <li className="list-none rounded-xl border border-border-subtle bg-surface-muted/50 p-8 text-center">
                        <p className="font-medium text-foreground">Ainda não há posições neste ranking</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {activeTab === "streak"
                                ? "As sequências de treino aparecerão aqui quando houver atividade."
                                : "Os treinos concluídos aparecerão aqui quando houver atividade."}
                        </p>
                    </li>
                ) : (
                    leaderboard.map((user) => (
                        <LeaderboardEntry key={user.id} user={user} type={activeTab} />
                    ))
                )}
            </ol>
        </div>
    );
}

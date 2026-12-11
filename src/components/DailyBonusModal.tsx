// src/components/DailyBonusModal.tsx
// Modal for displaying and claiming daily login bonus

"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Gift, Zap, X, Check, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiGet, apiPost } from "@/lib/apiClient";

type DailyBonusStatus = {
    streak: number;
    lastClaimAt: string | null;
    canClaim: boolean;
    nextReward: number;
    rewards: number[];
    todayIndex: number;
};

type ClaimResult = {
    success: boolean;
    xpAwarded: number;
    newStreak: number;
    isWeekComplete: boolean;
    totalXP: number;
    level: number;
    leveledUp: boolean;
};

type DailyBonusModalProps = {
    onClose: () => void;
    onClaimed?: (result: ClaimResult) => void;
};

const DAY_NAMES = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function DailyBonusModal({ onClose, onClaimed }: DailyBonusModalProps) {
    const [status, setStatus] = useState<DailyBonusStatus | null>(null);
    const [loading, setLoading] = useState(true);
    const [claiming, setClaiming] = useState(false);
    const [claimed, setClaimed] = useState(false);
    const [claimResult, setClaimResult] = useState<ClaimResult | null>(null);

    // Fetch status on mount
    useEffect(() => {
        async function fetchStatus() {
            try {
                const data = await apiGet<DailyBonusStatus>("/api/me/daily-bonus");
                setStatus(data);
            } catch (error) {
                console.error("[DailyBonus] Failed to fetch status:", error);
            } finally {
                setLoading(false);
            }
        }
        fetchStatus();
    }, []);

    const handleClose = useCallback((e?: React.MouseEvent) => {
        e?.stopPropagation();
        onClose();
    }, [onClose]);

    const handleClaim = useCallback(async () => {
        if (!status?.canClaim || claiming) return;

        setClaiming(true);
        try {
            const result = await apiPost<ClaimResult>("/api/me/daily-bonus", {});
            if (result.success) {
                setClaimed(true);
                setClaimResult(result);
                onClaimed?.(result);
            }
        } catch (error) {
            console.error("[DailyBonus] Failed to claim:", error);
        } finally {
            setClaiming(false);
        }
    }, [status, claiming, onClaimed]);

    if (loading) {
        return (
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Bônus Diário"
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm"
            >
                <div className="w-80 h-64 rounded-2xl bg-surface animate-pulse" />
            </div>
        );
    }

    if (!status) {
        return null;
    }

    return (
        <AnimatePresence>
            <motion.div
                role="dialog"
                aria-modal="true"
                aria-label="Bônus Diário"
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={handleClose}
            >
                <motion.div
                    className="relative w-full max-w-sm rounded-3xl border border-border bg-surface p-6 shadow-2xl overflow-hidden"
                    initial={{ scale: 0.9, y: 20 }}
                    animate={{ scale: 1, y: 0 }}
                    exit={{ scale: 0.9, y: 20 }}
                    onClick={(e) => e.stopPropagation()}
                >
                    {/* Close button - higher z-index and better styling */}
                    <button
                        type="button"
                        onClick={handleClose}
                        className="absolute top-4 right-4 z-20 p-2 rounded-full bg-surface-muted hover:bg-muted transition-colors"
                        aria-label="Fechar"
                    >
                        <X className="h-5 w-5 text-foreground" />
                    </button>

                    {/* Background decoration */}
                    <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-gradient-to-br from-yellow-500/20 to-orange-500/20 blur-3xl pointer-events-none" />
                    <div className="absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-gradient-to-br from-primary/20 to-purple-500/20 blur-3xl pointer-events-none" />

                    {/* Content */}
                    <div className="relative z-10">
                        {/* Header */}
                        <div className="text-center mb-6">
                            <motion.div
                                className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-yellow-500 to-orange-500 text-white mb-3"
                                animate={{ rotate: [0, -10, 10, -10, 0] }}
                                transition={{ duration: 0.5, delay: 0.3 }}
                            >
                                <Gift className="h-8 w-8" />
                            </motion.div>
                            <h2 className="text-xl font-bold text-foreground">
                                {claimed ? "Bônus Coletado! 🎉" : "Bônus Diário"}
                            </h2>
                            <p className="text-sm text-muted-foreground mt-1">
                                {claimed
                                    ? `+${claimResult?.xpAwarded} XP adicionados!`
                                    : status.canClaim
                                        ? "Colete seu bônus de hoje!"
                                        : "Volte amanhã para mais!"}
                            </p>
                        </div>

                        {/* Weekly calendar */}
                        <div className="grid grid-cols-7 gap-1.5 mb-6">
                            {status.rewards.map((xp, idx) => {
                                const isCompleted = idx < status.streak;
                                const isToday = idx === status.todayIndex;

                                return (
                                    <motion.div
                                        key={idx}
                                        className={cn(
                                            "flex flex-col items-center p-2 rounded-xl border transition-all",
                                            isCompleted
                                                ? "border-green-500/50 bg-green-500/10"
                                                : isToday
                                                    ? "border-yellow-500/50 bg-yellow-500/10 ring-2 ring-yellow-500/30"
                                                    : "border-border-subtle bg-surface-muted/50"
                                        )}
                                        initial={isToday ? { scale: 0.9 } : {}}
                                        animate={isToday ? { scale: 1 } : {}}
                                        transition={{ type: "spring", delay: 0.1 * idx }}
                                    >
                                        <span className="text-[10px] text-muted-foreground mb-1">
                                            {DAY_NAMES[idx]}
                                        </span>
                                        {isCompleted ? (
                                            <Check className="h-4 w-4 text-green-500" />
                                        ) : (
                                            <span
                                                className={cn(
                                                    "text-xs font-bold",
                                                    isToday ? "text-yellow-500" : "text-muted-foreground"
                                                )}
                                            >
                                                {xp}
                                            </span>
                                        )}
                                    </motion.div>
                                );
                            })}
                        </div>

                        {/* Today's reward */}
                        {status.canClaim && !claimed && (
                            <motion.div
                                className="flex items-center justify-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/30 mb-4"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.4 }}
                            >
                                <Zap className="h-6 w-6 text-yellow-500 fill-yellow-500" />
                                <span className="text-2xl font-bold text-yellow-500">
                                    +{status.nextReward} XP
                                </span>
                            </motion.div>
                        )}

                        {/* Claim result animation */}
                        {claimed && claimResult && (
                            <motion.div
                                className="flex items-center justify-center gap-3 p-4 rounded-2xl bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/30 mb-4"
                                initial={{ scale: 0.8, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ type: "spring", stiffness: 300 }}
                            >
                                <Sparkles className="h-6 w-6 text-green-500" />
                                <div>
                                    <p className="font-bold text-green-500">
                                        Dia {claimResult.newStreak} completo!
                                    </p>
                                    {claimResult.isWeekComplete && (
                                        <p className="text-xs text-green-400">
                                            🎉 Semana completa! Bônus máximo!
                                        </p>
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {/* Action button */}
                        {status.canClaim && !claimed ? (
                            <motion.button
                                type="button"
                                className={cn(
                                    "w-full py-3 rounded-xl font-semibold text-white transition-all",
                                    "bg-gradient-to-r from-yellow-500 to-orange-500",
                                    "hover:from-yellow-600 hover:to-orange-600",
                                    "disabled:opacity-50 disabled:cursor-not-allowed"
                                )}
                                onClick={handleClaim}
                                disabled={claiming}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                            >
                                {claiming ? "Coletando..." : "Coletar Bônus! 🎁"}
                            </motion.button>
                        ) : (
                            <button
                                type="button"
                                className="w-full py-3 rounded-xl font-semibold bg-surface-muted text-muted-foreground hover:bg-muted transition-colors"
                                onClick={handleClose}
                            >
                                {claimed ? "Continuar" : "OK, até amanhã!"}
                            </button>
                        )}

                        {/* Streak info */}
                        <p className="text-center text-xs text-muted-foreground mt-4">
                            {status.streak > 0
                                ? `🔥 ${status.streak} dia(s) seguidos`
                                : "Comece sua sequência diária!"}
                        </p>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}

// Hook to check if should show daily bonus modal
export function useDailyBonusCheck() {
    const [shouldShow, setShouldShow] = useState(false);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function check() {
            try {
                const data = await apiGet<DailyBonusStatus>("/api/me/daily-bonus");
                setShouldShow(data.canClaim);
            } catch (error) {
                console.error("[DailyBonus] Check failed:", error);
            } finally {
                setLoading(false);
            }
        }

        // Small delay to not block initial render
        const timer = setTimeout(check, 1000);
        return () => clearTimeout(timer);
    }, []);

    return { shouldShow, loading, setShouldShow };
}

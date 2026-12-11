// src/features/tasks/components/exercise-types/SupersetExerciseCard.tsx
"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Check, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { getExerciseTypeChipMeta, getPrimaryMuscleChipMeta } from "@/lib/exerciseTypes";
import { MAX_BASE_EXERCISE_SETS } from "@/lib/exerciseSetCount";

type SupersetConfig = {
    pairedExerciseName: string;
    restBetweenSupersets: number;
};

type Props = {
    exerciseAName: string;
    exerciseBName: string;
    sets: number;
    repsMin: number;
    repsMax: number;
    config: SupersetConfig;
    setsProgress: boolean[]; // Array de tamanho sets * 2 (A1, B1, A2, B2, etc)
    onSetComplete: (setIndex: number) => void;
    muscleA?: string | null;
    muscleB?: string | null;
};

export default function SupersetExerciseCard({
    exerciseAName,
    exerciseBName,
    sets,
    repsMin,
    repsMax,
    config,
    setsProgress,
    onSetComplete,
    muscleA,
    muscleB,
}: Props) {
    if (!Number.isSafeInteger(sets) || sets < 1 || sets > MAX_BASE_EXERCISE_SETS) return null;
    const safeProgress = Array.from({ length: sets * 2 }, (_, index) => setsProgress[index] === true);
    const typeMeta = getExerciseTypeChipMeta("SUPERSET");
    const muscleMetaA = getPrimaryMuscleChipMeta(muscleA);
    const muscleMetaB = getPrimaryMuscleChipMeta(muscleB);

    // Cada "round" tem A + B
    const totalRounds = sets;
    const completedRounds = Math.floor(safeProgress.filter(Boolean).length / 2);
    const allComplete = safeProgress.every(Boolean);

    // Próximo exercício a fazer
    const nextIndex = safeProgress.findIndex((done) => !done);
    const currentRound = Math.floor(nextIndex / 2);
    const isExerciseA = nextIndex % 2 === 0;

    return (
        <div className="rounded-xl border border-orange-500/30 bg-surface-muted/50 p-4 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <span className={`badge ${typeMeta.className}`}>
                        {typeMeta.emoji} {typeMeta.label}
                    </span>
                </div>

                {/* Progress */}
                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                        {completedRounds}/{totalRounds} rounds
                    </span>
                    <div className="h-1.5 w-16 rounded-full bg-surface-muted overflow-hidden">
                        <motion.div
                            className="h-full bg-orange-500"
                            animate={{ width: `${(completedRounds / totalRounds) * 100}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Exercise pair display */}
            <div className="flex items-center gap-2">
                {/* Exercise A */}
                <div className={cn(
                    "flex-1 rounded-lg border p-3 transition-all",
                    !allComplete && isExerciseA
                        ? "border-orange-500/50 bg-orange-500/10 ring-1 ring-orange-500/30"
                        : "border-border-subtle bg-surface"
                )}>
                    {/* Header A */}
                    <div className="flex flex-col gap-1 mb-1">
                        <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-[10px] font-bold text-orange-400">
                                A
                            </span>
                            <span className="text-xs font-semibold text-foreground truncate">
                                {exerciseAName}
                            </span>
                        </div>
                        {muscleMetaA && (
                            <span className={`badge self-start ml-7 text-[9px] px-1.5 py-0 h-auto ${muscleMetaA.className}`}>
                                {muscleMetaA.label}
                            </span>
                        )}
                    </div>
                    <span className="text-[11px] text-muted-foreground block mt-1 ml-7">
                        {sets}×{repsMin}-{repsMax} reps
                    </span>
                </div>

                {/* Lightning connector */}
                <div className="shrink-0">
                    <Zap className="h-4 w-4 text-orange-500" fill="currentColor" />
                </div>

                {/* Exercise B */}
                <div className={cn(
                    "flex-1 rounded-lg border p-3 transition-all",
                    !allComplete && !isExerciseA
                        ? "border-orange-500/50 bg-orange-500/10 ring-1 ring-orange-500/30"
                        : "border-border-subtle bg-surface"
                )}>
                    {/* Header B */}
                    <div className="flex flex-col gap-1 mb-1">
                        <div className="flex items-center gap-2">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-500/20 text-[10px] font-bold text-orange-400">
                                B
                            </span>
                            <span className="text-xs font-semibold text-foreground truncate">
                                {exerciseBName}
                            </span>
                        </div>
                        {muscleMetaB && (
                            <span className={`badge self-start ml-7 text-[9px] px-1.5 py-0 h-auto ${muscleMetaB.className}`}>
                                {muscleMetaB.label}
                            </span>
                        )}
                    </div>
                    <span className="text-[11px] text-muted-foreground block mt-1 ml-7">
                        {sets}×{repsMin}-{repsMax} reps
                    </span>
                </div>
            </div>

            {/* Info */}
            <div className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground">
                <span>Execute A → B sem descanso</span>
                {config.restBetweenSupersets > 0 && (
                    <span>• {config.restBetweenSupersets}s após cada round</span>
                )}
            </div>

            {/* Rounds progress */}
            <div className="space-y-2">
                {Array.from({ length: totalRounds }).map((_, roundIndex) => {
                    const aIndex = roundIndex * 2;
                    const bIndex = roundIndex * 2 + 1;
                    const aComplete = safeProgress[aIndex];
                    const bComplete = safeProgress[bIndex];
                    const roundComplete = aComplete && bComplete;
                    const isCurrentRound = roundIndex === currentRound && !allComplete;

                    return (
                        <div
                            key={roundIndex}
                            className={cn(
                                "flex items-center gap-2 rounded-lg border p-2 transition-all",
                                roundComplete
                                    ? "border-emerald-500/30 bg-emerald-500/10"
                                    : isCurrentRound
                                        ? "border-orange-500/30 bg-orange-500/5"
                                        : "border-border-subtle bg-surface/50 opacity-60"
                            )}
                        >
                            <span className="text-xs font-medium text-muted-foreground w-16">
                                Round {roundIndex + 1}
                            </span>

                            {/* A button */}
                            <motion.button
                                type="button"
                                disabled={aIndex > nextIndex && !aComplete}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => {
                                    if (aIndex === nextIndex || aComplete) {
                                        if (typeof window !== "undefined") {
                                            import("@/hooks/useHapticFeedback").then(({ haptic }) => {
                                                haptic(aComplete ? "light" : "success");
                                            });
                                        }
                                        onSetComplete(aIndex);
                                    }
                                }}
                                className={cn(
                                    "flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-all",
                                    aComplete
                                        ? "bg-emerald-500/20 text-emerald-400"
                                        : aIndex === nextIndex
                                            ? "bg-orange-500/20 text-orange-400 ring-1 ring-orange-500/50"
                                            : "bg-surface-muted text-muted-foreground"
                                )}
                            >
                                {aComplete ? <Check className="h-3 w-3" /> : "A"}
                            </motion.button>

                            <span className="text-orange-500 text-xs">→</span>

                            {/* B button */}
                            <motion.button
                                type="button"
                                disabled={bIndex > nextIndex && !bComplete}
                                whileTap={{ scale: 0.95 }}
                                onClick={() => {
                                    if (bIndex === nextIndex || bComplete) {
                                        if (typeof window !== "undefined") {
                                            import("@/hooks/useHapticFeedback").then(({ haptic }) => {
                                                haptic(bComplete ? "light" : "success");
                                            });
                                        }
                                        onSetComplete(bIndex);
                                    }
                                }}
                                className={cn(
                                    "flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-all",
                                    bComplete
                                        ? "bg-emerald-500/20 text-emerald-400"
                                        : bIndex === nextIndex
                                            ? "bg-orange-500/20 text-orange-400 ring-1 ring-orange-500/50"
                                            : "bg-surface-muted text-muted-foreground"
                                )}
                            >
                                {bComplete ? <Check className="h-3 w-3" /> : "B"}
                            </motion.button>

                            {roundComplete && (
                                <span className="ml-auto text-[10px] text-emerald-500">✓</span>
                            )}
                        </div>
                    );
                })}
            </div>

            {/* Completion */}
            <AnimatePresence>
                {allComplete && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-center gap-2 rounded-lg bg-emerald-500/20 border border-emerald-500/30 p-3"
                    >
                        <span className="text-lg">⚡</span>
                        <span className="text-sm font-medium text-emerald-400">
                            Superset Completo!
                        </span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// src/features/tasks/components/exercise-types/DropSetExerciseCard.tsx
"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import {
    type DropSetConfig,
    calculateDropSetWeights,
    getExerciseTypeChipMeta,
    getPrimaryMuscleChipMeta,
} from "@/lib/exerciseTypes";

type Props = {
    exerciseName: string;
    config: DropSetConfig;
    baseWeight?: number;
    dropsProgress: boolean[];
    onDropComplete: (dropIndex: number) => void;
    loadSuggestion?: string;
    restSeconds?: number;
    primaryMuscle?: string | null;
};

export default function DropSetExerciseCard({
    exerciseName,
    config,
    baseWeight,
    dropsProgress,
    onDropComplete,
    loadSuggestion,
    restSeconds,
    primaryMuscle,
}: Props) {
    const typeMeta = getExerciseTypeChipMeta("DROP_SET");
    const muscleMeta = getPrimaryMuscleChipMeta(primaryMuscle);

    // Calcular pesos reais
    const actualBaseWeight = baseWeight ?? (loadSuggestion ? parseFloat(loadSuggestion) : undefined);
    const calculatedWeights = actualBaseWeight
        ? calculateDropSetWeights(actualBaseWeight, config)
        : null;

    // Encontrar próxima queda a fazer
    const nextDropIndex = dropsProgress.findIndex((done) => !done);
    const allComplete = dropsProgress.every(Boolean);
    const completedCount = dropsProgress.filter(Boolean).length;

    return (
        <div className="rounded-xl border border-violet-500/30 bg-surface-muted/50 p-4 space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-foreground">{exerciseName}</h4>
                    <span className={`badge ${typeMeta.className}`}>
                        {typeMeta.emoji} {typeMeta.label}
                    </span>
                    {muscleMeta && (
                        <span className={`badge shrink-0 text-[10px] px-1.5 py-0.5 h-auto ${muscleMeta.className}`}>
                            {muscleMeta.label}
                        </span>
                    )}
                </div>

                {/* Progress indicator */}
                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                        {completedCount}/{config.totalDrops}
                    </span>
                    <div className="h-1.5 w-16 rounded-full bg-surface-muted overflow-hidden">
                        <motion.div
                            className="h-full bg-violet-500"
                            initial={{ width: 0 }}
                            animate={{ width: `${(completedCount / config.totalDrops) * 100}%` }}
                            transition={{ duration: 0.3 }}
                        />
                    </div>
                </div>
            </div>

            {/* Info badges */}
            <div className="flex flex-wrap gap-2 text-[11px]">
                {loadSuggestion && (
                    <span className="rounded-md bg-surface border border-border-subtle px-2 py-1 text-muted-foreground">
                        Base: {loadSuggestion}
                    </span>
                )}
                {config.restBetweenDrops > 0 && (
                    <span className="rounded-md bg-surface border border-border-subtle px-2 py-1 text-muted-foreground">
                        ⏱️ {config.restBetweenDrops}s entre quedas
                    </span>
                )}
                {restSeconds && (
                    <span className="rounded-md bg-surface border border-border-subtle px-2 py-1 text-muted-foreground">
                        {restSeconds}s descanso final
                    </span>
                )}
            </div>

            {/* Drops visual */}
            <div className="space-y-2">
                {config.drops.map((drop, index) => {
                    const isComplete = dropsProgress[index];
                    const isActive = index === nextDropIndex;
                    const weight = calculatedWeights?.[index];

                    return (
                        <motion.button
                            key={index}
                            type="button"
                            disabled={index > nextDropIndex && !allComplete}
                            whileTap={isActive ? { scale: 0.98 } : {}}
                            onClick={() => {
                                if (isActive || isComplete) {
                                    // Haptic feedback
                                    if (typeof window !== "undefined") {
                                        import("@/hooks/useHapticFeedback").then(({ haptic }) => {
                                            haptic(isComplete ? "light" : "success");
                                        });
                                    }
                                    onDropComplete(index);
                                }
                            }}
                            className={cn(
                                "relative w-full flex items-center gap-3 rounded-lg border p-3 transition-all",
                                isComplete
                                    ? "border-emerald-500/40 bg-emerald-500/10"
                                    : isActive
                                        ? "border-violet-500/50 bg-violet-500/10 ring-2 ring-violet-500/30"
                                        : "border-border-subtle bg-surface opacity-60"
                            )}
                        >
                            {/* Drop number */}
                            <div className={cn(
                                "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                                isComplete
                                    ? "bg-emerald-500 text-white"
                                    : isActive
                                        ? "bg-violet-500 text-white"
                                        : "bg-surface-muted text-muted-foreground"
                            )}>
                                {isComplete ? (
                                    <Check className="h-4 w-4" strokeWidth={3} />
                                ) : (
                                    index + 1
                                )}
                            </div>

                            {/* Drop info */}
                            <div className="flex-1 text-left">
                                <div className="flex items-center gap-2">
                                    {index === 0 ? (
                                        <span className="text-xs font-medium text-foreground">Base</span>
                                    ) : (
                                        <span className="text-xs font-medium text-foreground">
                                            -{drop.reduction}{config.weightMode === "percentage" ? "%" : "kg"}
                                        </span>
                                    )}
                                    {weight && (
                                        <span className="text-xs text-violet-400 font-semibold">
                                            {weight}kg
                                        </span>
                                    )}
                                </div>
                                <span className="text-[11px] text-muted-foreground">
                                    {drop.reps} repetições
                                </span>
                            </div>

                            {/* Active indicator */}
                            {isActive && !isComplete && (
                                <span className="text-xs font-medium text-violet-400">
                                    → Executar
                                </span>
                            )}

                            {/* Complete animation */}
                            <AnimatePresence>
                                {isComplete && (
                                    <motion.span
                                        initial={{ opacity: 0, scale: 0 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        exit={{ opacity: 0, scale: 0 }}
                                        className="text-xs text-emerald-500 font-medium"
                                    >
                                        ✓ Feito
                                    </motion.span>
                                )}
                            </AnimatePresence>
                        </motion.button>
                    );
                })}
            </div>

            {/* Completion celebration */}
            <AnimatePresence>
                {allComplete && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-center gap-2 rounded-lg bg-emerald-500/20 border border-emerald-500/30 p-3"
                    >
                        <span className="text-lg">🎉</span>
                        <span className="text-sm font-medium text-emerald-400">
                            Drop-Set Completo!
                        </span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

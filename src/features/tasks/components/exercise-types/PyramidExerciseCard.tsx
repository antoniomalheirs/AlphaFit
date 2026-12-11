// src/features/tasks/components/exercise-types/PyramidExerciseCard.tsx
"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { type PyramidConfig, getExerciseTypeChipMeta, getPrimaryMuscleChipMeta } from "@/lib/exerciseTypes";
import { normalizePyramidConfig } from "@/lib/exerciseSetCount";

type Props = {
    exerciseName: string;
    config: PyramidConfig;
    setsProgress: boolean[];
    onSetComplete: (setIndex: number) => void;
    restSeconds?: number;
    primaryMuscle?: string | null;
};

const DIRECTION_LABELS = {
    ascending: "📈 Crescente",
    descending: "📉 Decrescente",
    full: "🔺 Completa",
};

export default function PyramidExerciseCard({
    exerciseName,
    config: rawConfig,
    setsProgress,
    onSetComplete,
    restSeconds,
    primaryMuscle,
}: Props) {
    const config = normalizePyramidConfig(rawConfig);
    if (!config) return null;
    const safeProgress = Array.from({ length: config.sets.length }, (_, index) => setsProgress[index] === true);
    const typeMeta = getExerciseTypeChipMeta("PYRAMID");
    const muscleMeta = getPrimaryMuscleChipMeta(primaryMuscle);

    const nextSetIndex = safeProgress.findIndex((done) => !done);
    const allComplete = safeProgress.every(Boolean);
    const completedCount = safeProgress.filter(Boolean).length;

    // Encontrar peso máximo para visualização
    const maxWeight = Math.max(...config.sets.map((s) => s.weight));

    return (
        <div className="rounded-xl border border-blue-500/30 bg-surface-muted/50 p-4 space-y-4">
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

                {/* Progress */}
                <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                        {completedCount}/{config.sets.length}
                    </span>
                    <div className="h-1.5 w-16 rounded-full bg-surface-muted overflow-hidden">
                        <motion.div
                            className="h-full bg-blue-500"
                            animate={{ width: `${(completedCount / config.sets.length) * 100}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Direction badge */}
            <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="rounded-md bg-blue-500/20 border border-blue-500/30 px-2 py-1 text-blue-400 font-medium">
                    {DIRECTION_LABELS[config.direction]}
                </span>
                {restSeconds && (
                    <span className="rounded-md bg-surface border border-border-subtle px-2 py-1 text-muted-foreground">
                        {restSeconds}s descanso
                    </span>
                )}
            </div>

            {/* Pyramid visualization */}
            <div className="flex items-end justify-center gap-1 py-3">
                {config.sets.map((set, index) => {
                    const isComplete = safeProgress[index];
                    const isActive = index === nextSetIndex;
                    const heightPercent = maxWeight > 0 ? (set.weight / maxWeight) * 100 : 50;

                    return (
                        <motion.button
                            key={index}
                            type="button"
                            disabled={index > nextSetIndex && !allComplete}
                            whileTap={isActive ? { scale: 0.95 } : {}}
                            onClick={() => {
                                if (isActive || isComplete) {
                                    if (typeof window !== "undefined") {
                                        import("@/hooks/useHapticFeedback").then(({ haptic }) => {
                                            haptic(isComplete ? "light" : "success");
                                        });
                                    }
                                    onSetComplete(index);
                                }
                            }}
                            className="flex flex-col items-center gap-1"
                        >
                            <motion.div
                                className={cn(
                                    "w-10 rounded-t transition-all flex items-end justify-center",
                                    isComplete
                                        ? "bg-emerald-500"
                                        : isActive
                                            ? "bg-blue-500 ring-2 ring-blue-400/50"
                                            : "bg-blue-500/40"
                                )}
                                style={{ height: `${Math.max(heightPercent, 20)}px`, minHeight: "24px" }}
                                whileHover={isActive ? { scale: 1.05 } : {}}
                            >
                                <AnimatePresence>
                                    {isComplete && (
                                        <motion.span
                                            initial={{ scale: 0 }}
                                            animate={{ scale: 1 }}
                                            className="mb-1"
                                        >
                                            <Check className="h-3 w-3 text-white" strokeWidth={3} />
                                        </motion.span>
                                    )}
                                </AnimatePresence>
                            </motion.div>
                            <span className={cn(
                                "text-[10px] font-medium",
                                isActive ? "text-blue-400" : "text-muted-foreground"
                            )}>
                                {set.weight}kg
                            </span>
                            <span className="text-[9px] text-muted-foreground">
                                {set.reps}r
                            </span>
                        </motion.button>
                    );
                })}
            </div>

            {/* Current set indicator */}
            {!allComplete && nextSetIndex >= 0 && (
                <div className="flex items-center justify-center gap-2 rounded-lg bg-blue-500/10 border border-blue-500/20 p-2">
                    <span className="text-xs font-medium text-blue-400">
                        Próxima: {config.sets[nextSetIndex].weight}kg × {config.sets[nextSetIndex].reps} reps
                    </span>
                </div>
            )}

            {/* Completion */}
            <AnimatePresence>
                {allComplete && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-center gap-2 rounded-lg bg-emerald-500/20 border border-emerald-500/30 p-3"
                    >
                        <span className="text-lg">🏔️</span>
                        <span className="text-sm font-medium text-emerald-400">
                            Pirâmide Completa!
                        </span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

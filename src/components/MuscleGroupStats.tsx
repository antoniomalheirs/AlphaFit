// src/components/MuscleGroupStats.tsx
// Display workout counts and progress by muscle group

"use client";

import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { Trophy } from "lucide-react";

type MuscleStatData = {
    count: number;
    threshold: number;
    label: string;
    emoji: string;
    color: string;
    badgeEarned: boolean;
};

type MuscleGroupStatsProps = {
    stats: Record<string, MuscleStatData>;
    className?: string;
};

export function MuscleGroupStats({ stats, className }: MuscleGroupStatsProps) {
    const muscleGroups = Object.entries(stats);

    return (
        <motion.div
            className={cn("rounded-2xl border border-border-subtle bg-surface p-6", className)}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
        >
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                💪 Treinos por Grupo Muscular
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {muscleGroups.map(([key, data], idx) => {
                    const percent = Math.min(100, (data.count / data.threshold) * 100);

                    return (
                        <motion.div
                            key={key}
                            className={cn(
                                "relative rounded-xl border p-4 overflow-hidden",
                                data.badgeEarned
                                    ? "border-yellow-500/30 bg-gradient-to-br from-yellow-500/10 to-yellow-500/5"
                                    : "border-border-subtle bg-surface-muted/50"
                            )}
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.1 * idx }}
                        >
                            {/* Badge earned indicator */}
                            {data.badgeEarned && (
                                <div className="absolute top-2 right-2">
                                    <Trophy className="h-4 w-4 text-yellow-500" />
                                </div>
                            )}

                            <div className="flex items-center gap-2 mb-2">
                                <span className="text-xl">{data.emoji}</span>
                                <span className="font-medium text-foreground">{data.label}</span>
                            </div>

                            <div className="flex items-baseline gap-1 mb-2">
                                <span className="text-2xl font-bold" style={{ color: data.color }}>
                                    {data.count}
                                </span>
                                <span className="text-sm text-muted-foreground">
                                    / {data.threshold} treinos
                                </span>
                            </div>

                            {/* Progress bar */}
                            <div
                                className="h-2 rounded-full bg-surface-muted overflow-hidden"
                                role="progressbar"
                                aria-label={`Progresso de ${data.label} para a conquista`}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={Math.max(0, Math.min(100, percent))}
                                aria-valuetext={`${data.count} de ${data.threshold} treinos`}
                            >
                                <motion.div
                                    className="h-full rounded-full"
                                    style={{ backgroundColor: data.color }}
                                    initial={{ width: 0 }}
                                    animate={{ width: `${percent}%` }}
                                    transition={{ duration: 0.8, ease: "easeOut" }}
                                />
                            </div>

                            {data.badgeEarned && (
                                <p className="text-xs text-yellow-600 dark:text-yellow-400 mt-2">
                                    🏆 Badge conquistado!
                                </p>
                            )}
                        </motion.div>
                    );
                })}
            </div>
        </motion.div>
    );
}

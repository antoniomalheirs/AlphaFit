// src/features/exercises/components/ExercisesStats.tsx
"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { Dumbbell, Target, TrendingUp, BarChart3 } from "lucide-react";
import type { ExerciseTemplate } from "@/features/exercises/api";
import { MUSCLE_GROUPS, MUSCLE_LABELS, type MuscleGroup, getMuscleMeta } from "@/lib/muscleTypes";

type Props = {
    templates: ExerciseTemplate[];
};

function normalizeSecondary(raw: MuscleGroup[] | string | null | undefined): MuscleGroup[] {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    return String(raw).split(",").map((p) => p.trim().toUpperCase()).filter(Boolean) as MuscleGroup[];
}

export default function ExercisesStats({ templates }: Props) {
    const muscleData = useMemo(() => {
        const counts = Object.fromEntries(
            MUSCLE_GROUPS.map((mg) => [mg, { primary: 0, secondary: 0 }])
        ) as Record<MuscleGroup, { primary: number; secondary: number }>;

        templates.forEach((tpl) => {
            if (tpl.primaryMuscle && counts[tpl.primaryMuscle]) {
                counts[tpl.primaryMuscle].primary++;
            }
            const secondary = normalizeSecondary(tpl.secondaryMuscles);
            secondary.forEach((mg) => {
                if (counts[mg]) counts[mg].secondary++;
            });
        });

        return MUSCLE_GROUPS
            .map((mg) => ({
                muscle: mg,
                label: MUSCLE_LABELS[mg],
                meta: getMuscleMeta(mg),
                primary: counts[mg].primary,
                secondary: counts[mg].secondary,
                total: counts[mg].primary + counts[mg].secondary,
            }))
            .filter((d) => d.total > 0)
            .sort((a, b) => b.total - a.total);
    }, [templates]);

    const stats = useMemo(() => {
        const withVideo = templates.filter((t) => t.videoUrl).length;
        const withTips = templates.filter((t) => t.tips).length;
        const avgSecondary = templates.reduce((acc, t) => {
            return acc + normalizeSecondary(t.secondaryMuscles).length;
        }, 0) / (templates.length || 1);

        return {
            total: templates.length,
            withVideo,
            withTips,
            avgSecondary: avgSecondary.toFixed(1),
        };
    }, [templates]);

    const maxTotal = Math.max(...muscleData.map((d) => d.total), 1);

    return (
        <div className="space-y-4 lg:space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="compact-card"
                >
                    <div className="flex items-center gap-3 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                            <Dumbbell className="h-5 w-5 text-primary" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">Total Exercícios</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground lg:text-3xl">{stats.total}</p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="compact-card"
                >
                    <div className="flex items-center gap-3 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                            <TrendingUp className="h-5 w-5 text-emerald-500" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">Com Vídeo</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground lg:text-3xl">{stats.withVideo}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                        {((stats.withVideo / stats.total) * 100).toFixed(0)}% do total
                    </p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="compact-card"
                >
                    <div className="flex items-center gap-3 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                            <Target className="h-5 w-5 text-amber-500" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">Com Dicas</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground lg:text-3xl">{stats.withTips}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                        {((stats.withTips / stats.total) * 100).toFixed(0)}% do total
                    </p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="compact-card"
                >
                    <div className="flex items-center gap-3 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-rose-500/10 flex items-center justify-center">
                            <BarChart3 className="h-5 w-5 text-rose-500" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground">Média Músculos/Ex</span>
                    </div>
                    <p className="text-2xl font-bold text-foreground lg:text-3xl">{stats.avgSecondary}</p>
                    <p className="text-xs text-muted-foreground mt-1">músculos secundários</p>
                </motion.div>
            </div>

            {/* Muscle Distribution Chart */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="rounded-2xl border border-border-subtle bg-surface p-4 lg:p-6"
            >
                <div className="mb-4 flex items-center gap-3 lg:mb-6">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    <h3 className="font-semibold text-foreground">Distribuição por Grupo Muscular</h3>
                </div>

                {muscleData.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                        Nenhum exercício cadastrado ainda.
                    </div>
                ) : (
                    <div className="space-y-4">
                        {muscleData.map((data, index) => {
                            const percent = (data.total / maxTotal) * 100;

                            return (
                                <motion.div
                                    key={data.muscle}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.3 + index * 0.03 }}
                                    className="space-y-2"
                                >
                                    <div className="flex items-center justify-between text-sm">
                                        <span className="flex items-center gap-2 font-medium text-foreground">
                                            <span className={`${data.meta.className} rounded-md px-2 py-0.5 text-xs`}>
                                                {data.meta.emoji} {data.label}
                                            </span>
                                        </span>
                                        <span className="text-muted-foreground text-xs">
                                            {data.primary} primário • {data.secondary} secundário
                                        </span>
                                    </div>
                                    <div className="h-3 w-full rounded-full bg-border-subtle/60 overflow-hidden">
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${percent}%` }}
                                            transition={{ delay: 0.4 + index * 0.03, duration: 0.5 }}
                                            className="h-full rounded-full bg-gradient-to-r from-primary via-primary to-rose-500"
                                        />
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}

                <div className="mt-6 flex items-center gap-4 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                        Primário
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                        Secundário
                    </div>
                </div>
            </motion.div>
        </div>
    );
}

// src/features/analytics/components/HeatmapOverview.tsx
"use client";

import { motion } from "framer-motion";
import { Activity, Target, Zap } from "lucide-react";
import type { DayKey } from "@/lib/schemas";

type DailyTotals = {
    day: DayKey;
    planned: number;
    completed: number;
    percent: number;
};

type Totals = {
    tasks: number;
    exercises: number;
    planned: number;
    completed: number;
};

type Props = {
    dailyTotals: DailyTotals;
    totals: Totals;
    totalPercent: number;
    scopeLabel: string;
    subjectName?: string | null;
    range: number;
};

function formatDayLabel(day: DayKey) {
    const labels: Record<DayKey, string> = {
        MONDAY: "Segunda-feira",
        TUESDAY: "Terça-feira",
        WEDNESDAY: "Quarta-feira",
        THURSDAY: "Quinta-feira",
        FRIDAY: "Sexta-feira",
        SATURDAY: "Sábado",
        SUNDAY: "Domingo",
    };
    return labels[day];
}

export default function HeatmapOverview({
    dailyTotals,
    totals,
    totalPercent,
    scopeLabel,
    subjectName,
    range,
}: Props) {
    const hasDailyData = dailyTotals.planned > 0 || dailyTotals.completed > 0;

    return (
        <div className="space-y-6">
            {/* Hero Stats */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 }}
                    className="rounded-2xl border border-border-subtle bg-gradient-to-br from-primary/10 to-primary/5 p-5"
                >
                    <div className="flex items-center gap-3 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-primary/20 flex items-center justify-center">
                            <Activity className="h-5 w-5 text-primary" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                            Conclusão
                        </span>
                    </div>
                    <p className="text-3xl font-bold text-foreground">{totalPercent}%</p>
                    <p className="text-xs text-muted-foreground mt-1">
                        nos últimos {range} dias
                    </p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="rounded-2xl border border-border-subtle bg-surface p-5"
                >
                    <div className="flex items-center gap-3 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                            <Zap className="h-5 w-5 text-emerald-500" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                            Séries Feitas
                        </span>
                    </div>
                    <p className="text-3xl font-bold text-foreground">{totals.completed.toFixed(0)}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                        de {totals.planned.toFixed(0)} planejadas
                    </p>
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="rounded-2xl border border-border-subtle bg-surface p-5"
                >
                    <div className="flex items-center gap-3 mb-3">
                        <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
                            <Target className="h-5 w-5 text-amber-500" />
                        </div>
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                            Treinos
                        </span>
                    </div>
                    <p className="text-3xl font-bold text-foreground">{totals.tasks}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                        {totals.exercises} exercícios
                    </p>
                </motion.div>

            </div>

            {/* Today's Breakdown */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 }}
                className="rounded-2xl border border-border-subtle bg-surface p-6"
            >
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h3 className="text-lg font-semibold text-foreground">
                            Resumo de Hoje - {formatDayLabel(dailyTotals.day)}
                        </h3>
                        <p className="text-sm text-muted-foreground">
                            Séries considerando presença em agendas e marcações de conclusão.
                        </p>
                    </div>
                    <div className={`badge ${dailyTotals.percent >= 80 ? "badge-status-active" : "badge-status-inactive"}`}>
                        {dailyTotals.percent >= 80 ? "Excelente!" : dailyTotals.percent >= 50 ? "Bom progresso" : "Em andamento"}
                    </div>
                </div>

                {hasDailyData ? (
                    <div className="grid gap-4 sm:grid-cols-3">
                        <div className="rounded-xl bg-surface-muted/50 p-4 text-center">
                            <p className="text-xs font-medium text-muted-foreground mb-1">Planejado</p>
                            <p className="text-2xl font-bold text-foreground">{dailyTotals.planned.toFixed(1)}</p>
                            <p className="text-xs text-muted-foreground">séries</p>
                        </div>
                        <div className="rounded-xl bg-surface-muted/50 p-4 text-center">
                            <p className="text-xs font-medium text-muted-foreground mb-1">Concluído</p>
                            <p className="text-2xl font-bold text-emerald-500">{dailyTotals.completed.toFixed(1)}</p>
                            <p className="text-xs text-muted-foreground">séries</p>
                        </div>
                        <div className="rounded-xl bg-surface-muted/50 p-4 text-center">
                            <p className="text-xs font-medium text-muted-foreground mb-1">Aproveitamento</p>
                            <p className="text-2xl font-bold text-primary">{dailyTotals.percent}%</p>
                            <p className="text-xs text-muted-foreground">eficiência</p>
                        </div>
                    </div>
                ) : (
                    <div className="rounded-xl bg-surface-muted/30 p-6 text-center">
                        <p className="text-muted-foreground">Nenhum dado de treino para hoje ainda.</p>
                    </div>
                )}
            </motion.div>

            {/* Subject Info */}
            {subjectName && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4 text-center"
                >
                    <p className="text-sm text-muted-foreground">
                        Dados de <span className="font-semibold text-foreground">{subjectName}</span> ({scopeLabel})
                    </p>
                </motion.div>
            )}
        </div>
    );
}

// src/features/assessments/components/ClientAssessmentsView.tsx
"use client";

import { useMemo, useState } from "react";
import { Scale, Ruler, Percent, Activity } from "lucide-react";
import { useClientAssessments } from "@/features/assessments/useClientAssessments";
import { EmptyState, ErrorState, SkeletonCardGrid } from "@/components/states/AsyncStates";
import { formatNumber } from "@/lib/formatters";
import AssessmentCard from "./AssessmentCard";
import { AssessmentPeriodEmptyState, AssessmentPeriodFilter, type AssessmentHistoryRange } from "./AssessmentPeriodControls";

type Props = {
    clientId: number;
};

function calcBmi(weightKg: number | null, heightCm: number | null): number | null {
    if (!weightKg || !heightCm || heightCm <= 0) return null;
    const meters = heightCm / 100;
    const bmi = weightKg / (meters * meters);
    return Number.isFinite(bmi) ? Number(bmi.toFixed(1)) : null;
}

function getBmiCategory(bmi: number): { label: string; color: string } {
    if (bmi < 18.5) return { label: "Abaixo do peso", color: "text-sky-400" };
    if (bmi < 25) return { label: "Peso normal", color: "text-emerald-400" };
    if (bmi < 30) return { label: "Sobrepeso", color: "text-amber-400" };
    return { label: "Obesidade", color: "text-rose-400" };
}

export default function ClientAssessmentsView({ clientId }: Props) {
    const { assessments, hasData, isLoading, error, isOffline, mutate } = useClientAssessments(clientId);
    const [historyFilter, setHistoryFilter] = useState<AssessmentHistoryRange>("all");
    const [nowMs] = useState(() => Date.now());

    const filteredAssessments = useMemo(() => {
        if (!assessments || assessments.length === 0) return [];
        if (historyFilter === "all") return assessments;

        const days = historyFilter === "30" ? 30 : historyFilter === "60" ? 60 : 90;
        const cutoff = nowMs - days * 24 * 60 * 60 * 1000;

        return assessments.filter((a) => {
            const d = new Date(a.assessmentDate);
            return !isNaN(d.getTime()) && d.getTime() >= cutoff;
        });
    }, [assessments, historyFilter, nowMs]);

    // Stats from last assessment
    const last = assessments?.[0];
    const previous = assessments && assessments.length > 1 ? assessments[1] : null;

    const lastBmi = last ? calcBmi(last.weightKg ?? null, last.heightCm ?? null) : null;
    const prevBmi = previous ? calcBmi(previous.weightKg ?? null, previous.heightCm ?? null) : null;
    const weightDiff = last && previous && last.weightKg && previous.weightKg
        ? last.weightKg - previous.weightKg
        : null;
    const bmiDiff = lastBmi !== null && prevBmi !== null ? lastBmi - prevBmi : null;

    if (isLoading) {
        return (
            <div className="space-y-6">
                <div className="flex gap-3">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="h-20 w-36 rounded-xl bg-surface-muted animate-pulse" />
                    ))}
                </div>
                <SkeletonCardGrid cards={4} />
            </div>
        );
    }

    if (error && !hasData) {
        return (
            <ErrorState
                title="Não foi possível carregar avaliações"
                description="As avaliações deste aluno não estão disponíveis no momento."
                onRetry={() => void mutate()}
            />
        );
    }

    if (!assessments || assessments.length === 0) {
        return (
            <EmptyState
                title="Nenhuma avaliação encontrada"
                description="Seu treinador ainda não registrou nenhuma avaliação física."
                className="py-16"
            />
        );
    }

    return (
        <div className="space-y-6">
            {isOffline && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-sm text-amber-600">
                    Offline: mostrando avaliações recentes sincronizadas. Conecte-se para consultar o histórico completo.
                </div>
            )}
            {/* Stats Cards */}
            {last && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-border-subtle bg-surface p-4">
                        <div className="flex items-center gap-2 text-muted-foreground mb-2">
                            <Scale className="h-4 w-4" />
                            <span className="text-xs">Peso</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">
                            {formatNumber(last.weightKg, 1)} <span className="text-sm font-normal">kg</span>
                        </p>
                        {weightDiff !== null && Math.abs(weightDiff) >= 0.1 && (
                            <p className={`text-xs mt-1 ${weightDiff > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                                {weightDiff > 0 ? "▲" : "▼"} {formatNumber(Math.abs(weightDiff), 1)} kg
                            </p>
                        )}
                    </div>

                    <div className="rounded-2xl border border-border-subtle bg-surface p-4">
                        <div className="flex items-center gap-2 text-muted-foreground mb-2">
                            <Ruler className="h-4 w-4" />
                            <span className="text-xs">Altura</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">
                            {formatNumber(last.heightCm, 1)} <span className="text-sm font-normal">cm</span>
                        </p>
                    </div>

                    <div className="rounded-2xl border border-border-subtle bg-surface p-4">
                        <div className="flex items-center gap-2 text-muted-foreground mb-2">
                            <Percent className="h-4 w-4" />
                            <span className="text-xs">Gordura</span>
                        </div>
                        <p className="text-2xl font-bold text-foreground">
                            {last.bodyFatPct ? `${formatNumber(last.bodyFatPct, 1)}%` : "-"}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-border-subtle bg-surface p-4">
                        <div className="flex items-center gap-2 text-muted-foreground mb-2">
                            <Activity className="h-4 w-4" />
                            <span className="text-xs">IMC</span>
                        </div>
                        <p className={`text-2xl font-bold ${lastBmi ? getBmiCategory(lastBmi).color : "text-foreground"}`}>
                            {lastBmi ? formatNumber(lastBmi, 1) : "-"}
                        </p>
                        {lastBmi && (
                            <p className="text-xs text-muted-foreground">{getBmiCategory(lastBmi).label}</p>
                        )}
                        {bmiDiff !== null && Math.abs(bmiDiff) >= 0.1 && (
                            <p className={`text-xs mt-1 ${bmiDiff > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                                {bmiDiff > 0 ? "▲" : "▼"} {formatNumber(Math.abs(bmiDiff), 1)}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* Filter */}
            <AssessmentPeriodFilter
                value={historyFilter}
                onChange={setHistoryFilter}
                resultCount={filteredAssessments.length}
            />

            {/* Assessments List */}
            {filteredAssessments.length > 0 && (
                <div className="grid gap-4 md:grid-cols-2">
                    {filteredAssessments.map((assessment, index) => (
                        <AssessmentCard
                            key={assessment.id}
                            index={index}
                            assessment={assessment}
                            readOnly={true}
                        />
                    ))}
                </div>
            )}
            {filteredAssessments.length === 0 && assessments.length > 0 && (
                <AssessmentPeriodEmptyState onViewAll={() => setHistoryFilter("all")} />
            )}
        </div>
    );
}

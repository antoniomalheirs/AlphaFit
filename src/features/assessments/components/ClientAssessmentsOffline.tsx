// src/features/assessments/components/ClientAssessmentsOffline.tsx
// Client-side version that works offline - uses useMyAssessments for CLIENT users
"use client";

import { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { Activity } from "lucide-react";
import { useMyAssessments } from "@/features/assessments/useMyAssessments";
import { EmptyState, ErrorState, SkeletonCardGrid } from "@/components/states/AsyncStates";
import { formatDate, formatNumber } from "@/lib/formatters";
import AssessmentCard from "./AssessmentCard";
import { AssessmentPeriodEmptyState, AssessmentPeriodFilter, type AssessmentHistoryRange } from "./AssessmentPeriodControls";

function calcBmi(weightKg: number | null, heightCm: number | null): number | null {
    if (!weightKg || !heightCm || heightCm <= 0) return null;
    const meters = heightCm / 100;
    const bmi = weightKg / (meters * meters);
    return Number.isFinite(bmi) ? Number(bmi.toFixed(1)) : null;
}

/**
 * Client-side version for CLIENT users that works offline.
 * Uses useMyAssessments which fetches from /api/my-assessments and has proper offline fallback.
 */
export default function ClientAssessmentsOffline() {
    const { data: session, status } = useSession();
    const { assessments, hasData, isLoading, error, isOffline, mutate } = useMyAssessments();
    const [historyFilter, setHistoryFilter] = useState<AssessmentHistoryRange>("all");
    const [nowMs] = useState(() => Date.now());

    // ALL HOOKS MUST BE CALLED BEFORE ANY CONDITIONAL RETURNS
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
    const hasMeaningfulChange =
        (weightDiff !== null && Math.abs(weightDiff) >= 0.1) ||
        (bmiDiff !== null && Math.abs(bmiDiff) >= 0.1);

    // CONDITIONAL RETURNS AFTER ALL HOOKS
    // Show loading while session OR data is loading - BUT NOT when offline
    // When offline, session might never load, so we should proceed with offline data
    if ((status === "loading" || isLoading) && !isOffline) {
        return (
            <div className="space-y-6">
                <SkeletonCardGrid cards={4} />
            </div>
        );
    }

    // When online, require session. When offline, proceed anyway with cached data.
    if (!session?.user && !isOffline) {
        return null;
    }

    if (error && !hasData) {
        return (
            <ErrorState
                title="Não foi possível carregar avaliações"
                description="Suas avaliações não estão disponíveis no momento."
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
                <div className="mb-4 rounded-lg bg-amber-500/10 border border-amber-500/30 px-4 py-2 text-sm text-amber-600">
                    ⚠️ Offline: mostrando avaliações recentes sincronizadas. Conecte-se para consultar o histórico completo.
                </div>
            )}

            {/* A data deixa explícito o intervalo usado para calcular a variação. */}
            {previous && last && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-3 text-sm">
                    <div className="flex flex-col gap-1">
                        <span className="inline-flex items-center gap-2 font-medium text-foreground">
                            <Activity className="h-4 w-4 text-primary" />
                            Variação desde a avaliação anterior
                        </span>
                        <span className="text-xs text-muted-foreground">
                            {formatDate(previous.assessmentDate)} → {formatDate(last.assessmentDate)}
                        </span>
                    </div>
                    {hasMeaningfulChange ? (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                            {weightDiff !== null && Math.abs(weightDiff) >= 0.1 && (
                                <span className="text-muted-foreground">
                                    Peso {weightDiff > 0 ? "+" : "−"}{formatNumber(Math.abs(weightDiff), 1)} kg
                                </span>
                            )}
                            {bmiDiff !== null && Math.abs(bmiDiff) >= 0.1 && (
                                <span className="text-muted-foreground">
                                    IMC {bmiDiff > 0 ? "+" : "−"}{formatNumber(Math.abs(bmiDiff), 1)}
                                </span>
                            )}
                        </div>
                    ) : (
                        <span className="text-muted-foreground">
                            Sem variação relevante em peso e IMC.
                        </span>
                    )}
                </div>
            )}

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


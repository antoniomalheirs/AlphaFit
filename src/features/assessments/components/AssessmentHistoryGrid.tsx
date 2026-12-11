// src/features/assessments/components/AssessmentHistoryGrid.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Activity } from "lucide-react";
import { useAssessmentsContext } from "./AssessmentsTabsController";
import { useClientAssessments } from "@/features/assessments/useClientAssessments";
import { deleteClientAssessment, type ClientAssessment } from "@/features/assessments/api";
import { useToast } from "@/components/ui/toast";
import { ErrorState, SkeletonCardGrid } from "@/components/states/AsyncStates";
import { formatNumber } from "@/lib/formatters";
import { Button } from "@/components/ui/button";
import ClientSelectionEmptyState from "@/features/clients/components/ClientSelectionEmptyState";
import AssessmentCard from "./AssessmentCard";
import { AssessmentPeriodEmptyState, AssessmentPeriodFilter, type AssessmentHistoryRange } from "./AssessmentPeriodControls";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

const AssessmentEditDrawer = dynamic(() => import("./AssessmentEditDrawer"), { ssr: false });

function calcBmi(weightKg: number | null, heightCm: number | null): number | null {
    if (!weightKg || !heightCm || heightCm <= 0) return null;
    const meters = heightCm / 100;
    const bmi = weightKg / (meters * meters);
    return Number.isFinite(bmi) ? Number(bmi.toFixed(1)) : null;
}

export default function AssessmentHistoryGrid() {
    const { selectedClient, setActiveTab } = useAssessmentsContext();
    const { showToast } = useToast();

    const clientId = selectedClient?.id ?? 0;
    const { assessments, hasData, isLoading, error, mutate } = useClientAssessments(clientId);

    const [historyFilter, setHistoryFilter] = useState<AssessmentHistoryRange>("all");
    const [now] = useState(() => Date.now());
    const [editingAssessment, setEditingAssessment] = useState<ClientAssessment | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [pendingDelete, setPendingDelete] = useState<ClientAssessment | null>(null);

    useEffect(() => {
        setHistoryFilter("all");
    }, [clientId]);

    const filteredAssessments = useMemo(() => {
        if (!assessments || assessments.length === 0) return [];
        if (historyFilter === "all") return assessments;

        const days = historyFilter === "30" ? 30 : historyFilter === "60" ? 60 : 90;
        const cutoff = now - days * 24 * 60 * 60 * 1000;

        return assessments.filter((a) => {
            const d = new Date(a.assessmentDate);
            return !isNaN(d.getTime()) && d.getTime() >= cutoff;
        });
    }, [assessments, historyFilter, now]);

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

    const handleEdit = (assessment: ClientAssessment) => {
        setEditingAssessment(assessment);
        setDrawerOpen(true);
    };

    const handleDelete = (assessment: ClientAssessment) => setPendingDelete(assessment);

    const confirmDelete = async () => {
        if (!selectedClient || !pendingDelete) return;
        const assessment = pendingDelete;
        setDeletingId(assessment.id);
        try {
            await deleteClientAssessment(selectedClient.id, assessment.id);
            await mutate();
            showToast({ variant: "success", description: "Avaliação excluída." });
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao excluir avaliação." });
        } finally {
            setDeletingId(null);
            setPendingDelete(null);
        }
    };

    const handleCloseDrawer = () => {
        setDrawerOpen(false);
        setEditingAssessment(null);
    };

    const handleSaved = async () => {
        handleCloseDrawer();
        await mutate();
    };

    if (!selectedClient) {
        return (
            <ClientSelectionEmptyState />
        );
    }

    if (isLoading) {
        return (
            <div className="space-y-4 lg:space-y-6">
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
                description="O histórico deste aluno não está disponível no momento."
                onRetry={() => void mutate()}
            />
        );
    }

    return (
        <>
            <div className="space-y-4 lg:space-y-6">
                {/* A comparação acrescenta contexto; os valores atuais já aparecem no primeiro cartão do histórico. */}
                {hasMeaningfulChange ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-3 text-sm">
                        <span className="inline-flex items-center gap-2 font-medium text-foreground">
                            <Activity className="h-4 w-4 text-primary" />
                            Variação desde a avaliação anterior
                        </span>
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
                ) : !last ? (
                    <div className="compact-panel text-center">
                        <p className="text-muted-foreground">Nenhuma avaliação registrada ainda.</p>
                        <Button className="mt-4" onClick={() => setActiveTab("new-assessment")}>
                            Registrar primeira avaliação
                        </Button>
                    </div>
                ) : null}

                {/* Actions + Filter */}
                {(assessments?.length ?? 0) > 0 && (
                    <AssessmentPeriodFilter
                        value={historyFilter}
                        onChange={setHistoryFilter}
                        resultCount={filteredAssessments.length}
                    />
                )}

                {/* Assessments List */}
                {filteredAssessments.length > 0 && (
                    <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
                        {filteredAssessments.map((assessment, index) => {
                            return (
                                <AssessmentCard
                                    key={assessment.id}
                                    index={index}
                                    assessment={assessment}
                                    onEdit={handleEdit}
                                    onDelete={handleDelete}
                                    isDeleting={deletingId === assessment.id}
                                />
                            );
                        })}
                    </div>
                )}
                {filteredAssessments.length === 0 && (assessments?.length ?? 0) > 0 && (
                    <AssessmentPeriodEmptyState onViewAll={() => setHistoryFilter("all")} />
                )}
            </div>

            {/* Edit Drawer */}
            <AssessmentEditDrawer
                open={drawerOpen}
                onClose={handleCloseDrawer}
                assessment={editingAssessment}
                clientId={clientId}
                onSaved={handleSaved}
            />
            <ConfirmDialog
                open={Boolean(pendingDelete)}
                title="Excluir avaliação?"
                description="Esta avaliação será removida do histórico e não poderá ser recuperada."
                confirmLabel="Excluir avaliação"
                busyLabel="Excluindo…"
                busy={deletingId !== null}
                onConfirm={confirmDelete}
                onCancel={() => setPendingDelete(null)}
            />
        </>
    );
}

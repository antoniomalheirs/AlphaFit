// src/features/assessments/components/AssessmentCard.tsx
"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { Trash2, Edit3, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate, formatNumber } from "@/lib/formatters";
import { SwipeableListItem, PRESET_ACTIONS } from "@/components/ui/SwipeableListItem";
import type { ClientAssessment } from "@/features/assessments/api";

type Props = {
    assessment: ClientAssessment;
    index: number;
    onEdit?: (assessment: ClientAssessment) => void;
    onDelete?: (assessment: ClientAssessment) => void;
    isDeleting?: boolean;
    readOnly?: boolean;
    isOnline?: boolean;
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

function AssessmentCardContent({ assessment, bmi, bmiInfo }: {
    assessment: ClientAssessment;
    bmi: number | null;
    bmiInfo: { label: string; color: string } | null;
}) {
    const measurements = [
        { label: "Peito", value: assessment.chestCm },
        { label: "Cintura", value: assessment.waistCm },
        { label: "Quadril", value: assessment.hipCm },
        { label: "Coxa", value: assessment.thighCm },
        { label: "Braço", value: assessment.armCm },
    ].filter((measurement) => measurement.value !== null && measurement.value !== undefined);

    return (
        <>
            {/* Date */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium text-foreground">
                        {formatDate(assessment.assessmentDate)}
                    </span>
                </div>
                {bmiInfo && (
                    <span className={`badge ${bmiInfo.color.replace("text-", "bg-").replace("400", "500/20")} ${bmiInfo.color}`}>
                        IMC: {formatNumber(bmi, 1)}
                    </span>
                )}
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                    <span className="text-xs text-muted-foreground">Peso</span>
                    <p className="font-semibold text-foreground">{formatNumber(assessment.weightKg, 1)} kg</p>
                </div>
                <div>
                    <span className="text-xs text-muted-foreground">Altura</span>
                    <p className="font-semibold text-foreground">{formatNumber(assessment.heightCm, 1)} cm</p>
                </div>
                {assessment.bodyFatPct !== null && assessment.bodyFatPct !== undefined && (
                    <div>
                        <span className="text-xs text-muted-foreground">Gordura</span>
                        <p className="font-semibold text-foreground">{formatNumber(assessment.bodyFatPct, 1)}%</p>
                    </div>
                )}
                {measurements.map(({ label, value }) => (
                    <div key={label}>
                        <span className="text-xs text-muted-foreground">{label}</span>
                        <p className="font-semibold text-foreground">{formatNumber(value, 1)} cm</p>
                    </div>
                ))}
            </div>

            {/* Notes */}
            {assessment.notes && (
                <p className="mt-3 text-xs text-muted-foreground line-clamp-2">
                    {assessment.notes}
                </p>
            )}
        </>
    );
}

// Memoized to prevent re-renders when parent updates unrelated state
const AssessmentCard = memo(function AssessmentCard({ assessment, index, onEdit, onDelete, isDeleting, readOnly, isOnline = true }: Props) {
    const bmi = calcBmi(assessment.weightKg ?? null, assessment.heightCm ?? null);
    const bmiInfo = bmi ? getBmiCategory(bmi) : null;

    // Mobile: swipeable card
    const mobileCard = (
        <SwipeableListItem
            leftActions={!readOnly && isOnline && onEdit && onDelete ? [
                PRESET_ACTIONS.edit(() => onEdit(assessment)),
                PRESET_ACTIONS.delete(() => onDelete(assessment)),
            ] : []}
            className="rounded-2xl lg:hidden"
            disabled={readOnly || !isOnline}
        >
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03, duration: 0.2 }}
                className="rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm"
            >
                <AssessmentCardContent assessment={assessment} bmi={bmi} bmiInfo={bmiInfo} />

                {/* Swipe hint for mobile */}
                {!readOnly && isOnline && onEdit && onDelete && (
                    <p className="text-[10px] text-muted-foreground/50 text-center mt-3">
                        Arraste ou pressione ← para ver as ações
                    </p>
                )}
            </motion.div>
        </SwipeableListItem>
    );

    // Desktop: regular card with buttons
    const desktopCard = (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.03, duration: 0.2 }}
            className="hidden lg:block rounded-2xl border border-border-subtle bg-surface p-5 shadow-sm hover:border-border-subtle/80 transition-colors"
        >
            <AssessmentCardContent assessment={assessment} bmi={bmi} bmiInfo={bmiInfo} />

            {/* Actions for desktop */}
            {!readOnly && (
                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-border-subtle">
                    {onEdit && (
                        <Button variant="outline" size="md" onClick={() => onEdit(assessment)} disabled={!isOnline} className="gap-1.5">
                            <Edit3 className="h-3.5 w-3.5" />
                            Editar
                        </Button>
                    )}
                    {onDelete && (
                        <button
                            type="button"
                            onClick={() => onDelete(assessment)}
                            disabled={isDeleting || !isOnline}
                            aria-label={isDeleting ? "Excluindo avaliação" : "Excluir avaliação"}
                            title="Excluir avaliação"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition hover:text-red-500 hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 disabled:opacity-50"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    )}
                </div>
            )}
        </motion.div>
    );

    return (
        <>
            {mobileCard}
            {desktopCard}
        </>
    );
});

export default AssessmentCard;

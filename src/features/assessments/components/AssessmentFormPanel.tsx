// src/features/assessments/components/AssessmentFormPanel.tsx
"use client";

import { FormEvent, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useAssessmentsContext } from "./AssessmentsTabsController";
import { createClientAssessment, type CreateAssessmentPayload } from "@/features/assessments/api";
import { useClientAssessments } from "@/features/assessments/useClientAssessments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import ClientSelectionEmptyState from "@/features/clients/components/ClientSelectionEmptyState";
import { useOnlineStatus } from "@/hooks/useOffline";

type FormState = {
    weightKg: string;
    heightCm: string;
    bodyFatPct: string;
    chestCm: string;
    waistCm: string;
    hipCm: string;
    thighCm: string;
    armCm: string;
    notes: string;
};

const EMPTY_FORM: FormState = {
    weightKg: "",
    heightCm: "",
    bodyFatPct: "",
    chestCm: "",
    waistCm: "",
    hipCm: "",
    thighCm: "",
    armCm: "",
    notes: "",
};

function parseNumber(value: string): number | undefined {
    const normalized = value.trim().replace(",", ".");
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return undefined;
    const n = Number(normalized);
    return Number.isFinite(n) ? n : undefined;
}

export default function AssessmentFormPanel() {
    const { selectedClient, triggerRefresh, setActiveTab } = useAssessmentsContext();
    const { mutate } = useClientAssessments(selectedClient?.id ?? 0);
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();

    const [form, setForm] = useState<FormState>(EMPTY_FORM);
    const [saving, setSaving] = useState(false);

    const bmiPreview = useMemo(() => {
        const w = parseNumber(form.weightKg);
        const h = parseNumber(form.heightCm);
        if (!w || !h || h <= 0) return null;
        const meters = h / 100;
        const bmi = w / (meters * meters);
        return Number.isFinite(bmi) ? Number(bmi.toFixed(1)) : null;
    }, [form.weightKg, form.heightCm]);

    const resetForm = () => setForm(EMPTY_FORM);

    const handleChange = (field: keyof FormState, value: string) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();

        if (!selectedClient) {
            showToast({ variant: "error", description: "Nenhum cliente selecionado." });
            return;
        }

        if (!form.weightKg.trim() || !form.heightCm.trim()) {
            showToast({ variant: "error", description: "Peso e altura são obrigatórios." });
            return;
        }

        const measurementFields: Array<[keyof FormState, string]> = [
            ["weightKg", "Peso"],
            ["heightCm", "Altura"],
            ["bodyFatPct", "Gordura corporal"],
            ["chestCm", "Peito"],
            ["waistCm", "Cintura"],
            ["hipCm", "Quadril"],
            ["thighCm", "Coxa"],
            ["armCm", "Braço"],
        ];
        const invalidMeasurement = measurementFields.find(([field]) => {
            const value = form[field].trim();
            if (!value) return false;
            const parsed = parseNumber(value);
            return parsed === undefined || parsed <= 0;
        });
        if (invalidMeasurement) {
            const [field, label] = invalidMeasurement;
            showToast({ variant: "error", description: `${label}: informe um número maior que zero.` });
            document.getElementById(`assessment-${field}`)?.focus();
            return;
        }

        setSaving(true);
        try {
            const payload: CreateAssessmentPayload = {
                weightKg: parseNumber(form.weightKg),
                heightCm: parseNumber(form.heightCm),
            };

            if (form.bodyFatPct.trim()) payload.bodyFatPct = parseNumber(form.bodyFatPct);
            if (form.chestCm.trim()) payload.chestCm = parseNumber(form.chestCm);
            if (form.waistCm.trim()) payload.waistCm = parseNumber(form.waistCm);
            if (form.hipCm.trim()) payload.hipCm = parseNumber(form.hipCm);
            if (form.thighCm.trim()) payload.thighCm = parseNumber(form.thighCm);
            if (form.armCm.trim()) payload.armCm = parseNumber(form.armCm);
            if (form.notes.trim()) payload.notes = form.notes.trim();

            await createClientAssessment(selectedClient.id, payload);

            showToast({ variant: "success", description: "Avaliação registrada com sucesso!" });
            resetForm();
            triggerRefresh();
            await mutate();
            setActiveTab("assessments");
        } catch (err) {
            console.error("Erro ao registrar avaliação:", err);
            showToast({ variant: "error", description: "Erro ao registrar avaliação." });
        } finally {
            setSaving(false);
        }
    };

    if (!selectedClient) {
        return (
            <ClientSelectionEmptyState />
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto max-w-2xl"
        >
            <form
                onSubmit={handleSubmit}
                className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm lg:space-y-6 lg:rounded-3xl lg:p-8 lg:shadow-lg"
            >
                {/* Header */}
                <div className="space-y-2 border-b border-border-subtle pb-4 lg:pb-6">
                    <h2 className="text-lg font-semibold text-foreground lg:text-xl">
                        Dados da avaliação
                    </h2>
                </div>

                {/* Main Metrics */}
                <div className="space-y-3 lg:space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Medidas principais</h3>
                    <div className="grid gap-3 lg:grid-cols-3 lg:gap-4">
                        <div className="space-y-2">
                            <label htmlFor="assessment-weightKg" className="text-sm font-medium text-muted-foreground">Peso (kg) *</label>
                            <Input
                                id="assessment-weightKg"
                                value={form.weightKg}
                                onChange={(e) => handleChange("weightKg", e.target.value)}
                                placeholder="75,5"
                                className="h-11 text-base sm:text-sm"
                                type="text"
                                inputMode="decimal"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="assessment-heightCm" className="text-sm font-medium text-muted-foreground">Altura (cm) *</label>
                            <Input
                                id="assessment-heightCm"
                                value={form.heightCm}
                                onChange={(e) => handleChange("heightCm", e.target.value)}
                                placeholder="175"
                                className="h-11 text-base sm:text-sm"
                                type="text"
                                inputMode="decimal"
                                required
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="assessment-bodyFatPct" className="text-sm font-medium text-muted-foreground">Gordura (%)</label>
                            <Input
                                id="assessment-bodyFatPct"
                                value={form.bodyFatPct}
                                onChange={(e) => handleChange("bodyFatPct", e.target.value)}
                                placeholder="15,5"
                                className="h-11 text-base sm:text-sm"
                                type="text"
                                inputMode="decimal"
                            />
                        </div>
                    </div>

                    {/* BMI Preview */}
                    {bmiPreview && (
                        <div className="rounded-xl bg-surface-muted/50 p-4 text-center">
                            <p className="text-xs text-muted-foreground mb-1">IMC calculado</p>
                            <p className="text-2xl font-bold text-primary">{bmiPreview}</p>
                            <p className="text-xs text-muted-foreground">
                                {bmiPreview < 18.5 && "Abaixo do peso"}
                                {bmiPreview >= 18.5 && bmiPreview < 25 && "Peso normal"}
                                {bmiPreview >= 25 && bmiPreview < 30 && "Sobrepeso"}
                                {bmiPreview >= 30 && "Obesidade"}
                            </p>
                        </div>
                    )}
                </div>

                {/* Body Measurements */}
                <div className="space-y-3 lg:space-y-4">
                    <h3 className="text-sm font-medium text-foreground">Circunferências (opcional)</h3>
                    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-4">
                        <div className="space-y-2">
                            <label htmlFor="assessment-chestCm" className="text-sm font-medium text-muted-foreground">Peito (cm)</label>
                            <Input
                                id="assessment-chestCm"
                                value={form.chestCm}
                                onChange={(e) => handleChange("chestCm", e.target.value)}
                                placeholder="100"
                                className="h-11 text-base"
                                type="text"
                                inputMode="decimal"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="assessment-waistCm" className="text-sm font-medium text-muted-foreground">Cintura (cm)</label>
                            <Input
                                id="assessment-waistCm"
                                value={form.waistCm}
                                onChange={(e) => handleChange("waistCm", e.target.value)}
                                placeholder="80"
                                className="h-11 text-base"
                                type="text"
                                inputMode="decimal"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="assessment-hipCm" className="text-sm font-medium text-muted-foreground">Quadril (cm)</label>
                            <Input
                                id="assessment-hipCm"
                                value={form.hipCm}
                                onChange={(e) => handleChange("hipCm", e.target.value)}
                                placeholder="100"
                                className="h-11 text-base"
                                type="text"
                                inputMode="decimal"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="assessment-thighCm" className="text-sm font-medium text-muted-foreground">Coxa (cm)</label>
                            <Input
                                id="assessment-thighCm"
                                value={form.thighCm}
                                onChange={(e) => handleChange("thighCm", e.target.value)}
                                placeholder="55"
                                className="h-11 text-base"
                                type="text"
                                inputMode="decimal"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="assessment-armCm" className="text-sm font-medium text-muted-foreground">Braço (cm)</label>
                            <Input
                                id="assessment-armCm"
                                value={form.armCm}
                                onChange={(e) => handleChange("armCm", e.target.value)}
                                placeholder="35"
                                className="h-11 text-base"
                                type="text"
                                inputMode="decimal"
                            />
                        </div>
                    </div>
                </div>

                {/* Notes */}
                <div className="space-y-2">
                    <label htmlFor="assessment-notes" className="text-sm font-medium text-foreground">Observações</label>
                    <Textarea
                        id="assessment-notes"
                        value={form.notes}
                        onChange={(e) => handleChange("notes", e.target.value)}
                        rows={3}
                        placeholder="Observações sobre a avaliação, condições do dia, etc."
                        className="text-base sm:text-sm"
                    />
                </div>

                {/* Actions */}
                <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-4 border-t border-border-subtle">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            resetForm();
                            setActiveTab("assessments");
                        }}
                        className="w-full sm:w-auto h-11 sm:h-10"
                    >
                        Cancelar
                    </Button>
                    <Button type="submit" disabled={saving || !isOnline} className="w-full sm:w-auto px-8 h-11 sm:h-10 font-semibold">
                        {!isOnline ? "Offline" : saving ? "Salvando..." : "Registrar Avaliação"}
                    </Button>
                </div>
            </form>
        </motion.div>
    );
}

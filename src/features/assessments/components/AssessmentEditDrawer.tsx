// src/features/assessments/components/AssessmentEditDrawer.tsx
"use client";

import { useEffect, useRef, useState, FormEvent, useCallback } from "react";
import { motion, AnimatePresence, useDragControls, type PanInfo } from "framer-motion";
import { X, Save } from "lucide-react";
import { updateClientAssessment, type ClientAssessment } from "@/features/assessments/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/formatters";
import { useOnlineStatus } from "@/hooks/useOffline";

type Props = {
    open: boolean;
    onClose: () => void;
    assessment: ClientAssessment | null;
    clientId: number;
    onSaved: () => void;
};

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

function numToField(n: number | null | undefined): string {
    if (n === null || n === undefined || Number.isNaN(n)) return "";
    return n.toString().replace(".", ",");
}

export default function AssessmentEditDrawer({
    open,
    onClose,
    assessment,
    clientId,
    onSaved,
}: Props) {
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();
    const dragControls = useDragControls();
    const drawerRef = useRef<HTMLDivElement>(null);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const [isMobile, setIsMobile] = useState(false);
    const [form, setForm] = useState<FormState>({
        weightKg: "",
        heightCm: "",
        bodyFatPct: "",
        chestCm: "",
        waistCm: "",
        hipCm: "",
        thighCm: "",
        armCm: "",
        notes: "",
    });
    const [saving, setSaving] = useState(false);

    // Detect mobile
    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 640);
        check();
        window.addEventListener("resize", check);
        return () => window.removeEventListener("resize", check);
    }, []);

    useEffect(() => {
        if (assessment) {
            setForm({
                weightKg: numToField(assessment.weightKg),
                heightCm: numToField(assessment.heightCm),
                bodyFatPct: numToField(assessment.bodyFatPct),
                chestCm: numToField(assessment.chestCm),
                waistCm: numToField(assessment.waistCm),
                hipCm: numToField(assessment.hipCm),
                thighCm: numToField(assessment.thighCm),
                armCm: numToField(assessment.armCm),
                notes: assessment.notes ?? "",
            });
        }
    }, [assessment]);

    useEffect(() => {
        if (!open || !assessment) return;

        const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const focusFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());

        const handleDialogKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
                return;
            }

            if (event.key !== "Tab" || !drawerRef.current) return;
            const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
                'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            );
            const first = focusable.item(0);
            const last = focusable.item(focusable.length - 1);

            if (focusable.length === 0) {
                event.preventDefault();
                drawerRef.current.focus();
            } else if (event.shiftKey && (document.activeElement === first || !drawerRef.current.contains(document.activeElement))) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && (document.activeElement === last || !drawerRef.current.contains(document.activeElement))) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", handleDialogKeyDown);
        return () => {
            window.cancelAnimationFrame(focusFrame);
            document.removeEventListener("keydown", handleDialogKeyDown);
            if (previousFocus?.isConnected) previousFocus.focus();
        };
    }, [open, assessment, onClose]);

    const handleDragEnd = useCallback(
        (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
            if (info.offset.x > 100 || info.velocity.x > 500) {
                onClose();
            }
        },
        [onClose]
    );

    const handleChange = (field: keyof FormState, value: string) => {
        setForm((prev) => ({ ...prev, [field]: value }));
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!assessment) return;

        if (!form.weightKg.trim() || !form.heightCm.trim()) {
            showToast({ variant: "error", description: "Peso e altura são obrigatórios." });
            return;
        }

        setSaving(true);
        try {
            const payload: Record<string, string | undefined> = {};

            const fields = ["weightKg", "heightCm", "bodyFatPct", "chestCm", "waistCm", "hipCm", "thighCm", "armCm"] as const;
            for (const field of fields) {
                if (form[field].trim()) {
                    payload[field] = form[field].trim();
                }
            }
            if (form.notes.trim()) {
                payload.notes = form.notes.trim();
            }

            await updateClientAssessment(clientId, assessment.id, payload);
            showToast({ variant: "success", description: "Avaliação atualizada!" });
            onSaved();
        } catch (err) {
            console.error("Erro ao atualizar avaliação:", err);
            showToast({ variant: "error", description: "Erro ao atualizar avaliação." });
        } finally {
            setSaving(false);
        }
    };

    return (
        <AnimatePresence>
            {open && assessment && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 z-[100] bg-black/60"
                    />

                    {/* Drawer with swipe-to-close */}
                    <motion.div
                        initial={{ x: "100%" }}
                        animate={{ x: 0 }}
                        exit={{ x: "100%" }}
                        transition={{ type: "spring", damping: 25, stiffness: 200 }}
                        drag={isMobile ? "x" : false}
                        dragControls={dragControls}
                        dragConstraints={{ left: 0, right: 500 }}
                        dragElastic={0.1}
                        onDragEnd={handleDragEnd}
                        ref={drawerRef}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="assessment-edit-title"
                        tabIndex={-1}
                        className="fixed right-0 top-0 z-[100] h-full w-full max-w-lg overflow-y-auto bg-surface border-l border-border-subtle shadow-2xl"
                        style={{ touchAction: "pan-y" }}
                    >
                        {/* Mobile drag handle */}
                        {isMobile && (
                            <div
                                className="absolute left-0 inset-y-0 w-4 flex items-center cursor-grab active:cursor-grabbing z-20"
                                onPointerDown={(e) => dragControls.start(e)}
                            >
                                <div className="w-1.5 h-16 rounded-full bg-border-subtle/50 mx-auto" />
                            </div>
                        )}

                        {/* Header */}
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border-subtle bg-surface px-6 py-4">
                            <div className={isMobile ? "pl-3" : ""}>
                                <h2 id="assessment-edit-title" className="text-lg font-semibold text-foreground">Editar Avaliação</h2>
                                <p className="text-sm text-muted-foreground">
                                    {formatDate(assessment.assessmentDate)}
                                </p>
                            </div>
                            <button
                                ref={closeButtonRef}
                                type="button"
                                onClick={onClose}
                                aria-label="Fechar edição da avaliação"
                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Mobile swipe hint */}
                        {isMobile && (
                            <p className="text-[10px] text-muted-foreground/50 text-center py-2 border-b border-border-subtle/50">
                                → Arraste para fechar
                            </p>
                        )}

                        {/* Form */}
                        <form onSubmit={handleSubmit} className="p-6 space-y-6">
                            {/* Main Metrics */}
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-2">
                                    <label htmlFor="assessment-edit-weightKg" className="text-xs font-medium text-muted-foreground">Peso (kg) *</label>
                                    <Input
                                        id="assessment-edit-weightKg"
                                        value={form.weightKg}
                                        onChange={(e) => handleChange("weightKg", e.target.value)}
                                        inputMode="decimal"
                                        required
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label htmlFor="assessment-edit-heightCm" className="text-xs font-medium text-muted-foreground">Altura (cm) *</label>
                                    <Input
                                        id="assessment-edit-heightCm"
                                        value={form.heightCm}
                                        onChange={(e) => handleChange("heightCm", e.target.value)}
                                        inputMode="decimal"
                                        required
                                        className="h-11"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label htmlFor="assessment-edit-bodyFatPct" className="text-xs font-medium text-muted-foreground">Gordura (%)</label>
                                    <Input
                                        id="assessment-edit-bodyFatPct"
                                        value={form.bodyFatPct}
                                        onChange={(e) => handleChange("bodyFatPct", e.target.value)}
                                        inputMode="decimal"
                                        className="h-11"
                                    />
                                </div>
                            </div>

                            {/* Body Measurements */}
                            <div className="space-y-3">
                                <h3 className="text-sm font-medium text-foreground">Circunferências</h3>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <div className="space-y-2">
                                        <label htmlFor="assessment-edit-chestCm" className="text-xs font-medium text-muted-foreground">Peito (cm)</label>
                                        <Input
                                            id="assessment-edit-chestCm"
                                            value={form.chestCm}
                                            onChange={(e) => handleChange("chestCm", e.target.value)}
                                            inputMode="decimal"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="assessment-edit-waistCm" className="text-xs font-medium text-muted-foreground">Cintura (cm)</label>
                                        <Input
                                            id="assessment-edit-waistCm"
                                            value={form.waistCm}
                                            onChange={(e) => handleChange("waistCm", e.target.value)}
                                            inputMode="decimal"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="assessment-edit-hipCm" className="text-xs font-medium text-muted-foreground">Quadril (cm)</label>
                                        <Input
                                            id="assessment-edit-hipCm"
                                            value={form.hipCm}
                                            onChange={(e) => handleChange("hipCm", e.target.value)}
                                            inputMode="decimal"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="assessment-edit-thighCm" className="text-xs font-medium text-muted-foreground">Coxa (cm)</label>
                                        <Input
                                            id="assessment-edit-thighCm"
                                            value={form.thighCm}
                                            onChange={(e) => handleChange("thighCm", e.target.value)}
                                            inputMode="decimal"
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label htmlFor="assessment-edit-armCm" className="text-xs font-medium text-muted-foreground">Braço (cm)</label>
                                        <Input
                                            id="assessment-edit-armCm"
                                            value={form.armCm}
                                            onChange={(e) => handleChange("armCm", e.target.value)}
                                            inputMode="decimal"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Notes */}
                            <div className="space-y-2">
                                <label htmlFor="assessment-edit-notes" className="text-sm font-medium text-foreground">Observações</label>
                                <Textarea
                                    id="assessment-edit-notes"
                                    value={form.notes}
                                    onChange={(e) => handleChange("notes", e.target.value)}
                                    rows={3}
                                />
                            </div>

                            {/* Actions */}
                            <div className="flex gap-3 pt-4 border-t border-border-subtle">
                                <Button variant="outline" type="button" onClick={onClose} className="flex-1">
                                    Cancelar
                                </Button>
                                <Button type="submit" disabled={saving || !isOnline} className="flex-1 gap-2">
                                    <Save className="h-4 w-4" />
                                    {!isOnline ? "Offline" : saving ? "Salvando..." : "Salvar"}
                                </Button>
                            </div>
                        </form>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

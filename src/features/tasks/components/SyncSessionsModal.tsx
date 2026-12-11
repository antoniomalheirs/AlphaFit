// src/features/tasks/components/SyncSessionsModal.tsx
"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, RefreshCw, Calendar, AlertTriangle, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { syncSessionsPreview, syncSessionsConfirm, type SyncPreviewResult } from "@/features/tasks/sessionsApi";

type SyncSessionsModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    taskId: number;
    taskTitle: string;
    newDaysOfWeek: string[];
};

const WEEKDAYS_PT: Record<number, string> = {
    0: "Domingo",
    1: "Segunda",
    2: "Terça",
    3: "Quarta",
    4: "Quinta",
    5: "Sexta",
    6: "Sábado",
};

export default function SyncSessionsModal({
    isOpen,
    onClose,
    onSuccess,
    taskId,
    taskTitle,
    newDaysOfWeek,
}: SyncSessionsModalProps) {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [previewData, setPreviewData] = useState<SyncPreviewResult | null>(null);
    const [previewError, setPreviewError] = useState<string | null>(null);
    const dialogRef = useRef<HTMLDivElement>(null);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const onCloseRef = useRef(onClose);
    const confirmingRef = useRef(confirming);
    onCloseRef.current = onClose;
    confirmingRef.current = confirming;

    const loadPreview = useCallback(async () => {
        setLoading(true);
        setPreviewError(null);
        try {
            const result = await syncSessionsPreview(taskId, newDaysOfWeek);
            setPreviewData(result);
        } catch (error: unknown) {
            setPreviewError(error instanceof Error ? error.message : "Tente novamente.");
        } finally {
            setLoading(false);
        }
    }, [taskId, newDaysOfWeek, showToast]);

    // Carregar preview quando modal abre
    useEffect(() => {
        if (isOpen && taskId) {
            loadPreview();
        }
    }, [isOpen, taskId, loadPreview]);

    useEffect(() => {
        if (!isOpen) return;

        closeButtonRef.current?.focus();
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape" && !confirmingRef.current) {
                event.preventDefault();
                onCloseRef.current();
                return;
            }

            if (event.key !== "Tab" || !dialogRef.current) return;
            const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
                'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            );
            const first = focusable.item(0);
            const last = focusable.item(focusable.length - 1);
            if (!first || !last) return;
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [isOpen]);

    const handleConfirm = async () => {
        setConfirming(true);
        try {
            const result = await syncSessionsConfirm(taskId, newDaysOfWeek);

            showToast({
                variant: "success",
                title: "✅ Sessões sincronizadas!",
                description: result.message,
            });

            onSuccess();
        } catch (error: unknown) {
            showToast({
                variant: "error",
                title: "Erro ao sincronizar",
                description: error instanceof Error ? error.message : "Tente novamente",
            });
        } finally {
            setConfirming(false);
        }
    };

    const handleSkip = () => {
        onClose();
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60"
                onClick={(e) => e.target === e.currentTarget && onClose()}
            >
                <motion.div
                    ref={dialogRef}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="sync-sessions-title"
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="w-full max-w-md bg-surface border border-border-subtle rounded-2xl shadow-2xl overflow-hidden"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-4 border-b border-border-subtle bg-gradient-to-r from-amber-500/10 to-orange-500/10">
                        <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-amber-500/20">
                                <RefreshCw className="w-5 h-5 text-amber-500" />
                            </div>
                            <div>
                                <h2 id="sync-sessions-title" className="text-lg font-semibold text-foreground">
                                    Sincronizar Sessões
                                </h2>
                                <p className="text-xs text-muted-foreground">
                                    {taskTitle}
                                </p>
                            </div>
                        </div>
                        <button
                            ref={closeButtonRef}
                            type="button"
                            onClick={onClose}
                            aria-label="Fechar sincronização de sessões"
                            className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-surface-muted transition-colors"
                        >
                            <X className="w-5 h-5 text-muted-foreground" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="p-4 space-y-4">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-8">
                                <Loader2 className="w-8 h-8 animate-spin text-primary" />
                                <p className="mt-2 text-sm text-muted-foreground">
                                    Verificando sessões futuras...
                                </p>
                            </div>
                        ) : previewError ? (
                            <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-4">
                                <p className="font-medium text-foreground">Não foi possível verificar as sessões.</p>
                                <p className="mt-1 text-sm text-muted-foreground">{previewError}</p>
                            </div>
                        ) : previewData ? (
                            <>
                                {/* Mensagem principal */}
                                <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                                    <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
                                    <div className="text-sm">
                                        <p className="font-medium text-foreground">
                                            Dias de treino alterados
                                        </p>
                                        <p className="text-muted-foreground mt-1">
                                            Existem <span className="font-bold text-foreground">{previewData.futureSessions}</span> sessões agendadas.
                                            {previewData.toCancel > 0 && (
                                                <> Deseja excluir <span className="font-bold text-red-500">{previewData.toCancel}</span> sessões que estão em dias removidos?</>
                                            )}
                                        </p>
                                    </div>
                                </div>

                                {/* Detalhes */}
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-center">
                                        <CheckCircle2 className="w-5 h-5 text-green-500 mx-auto" />
                                        <p className="text-2xl font-bold text-green-500 mt-1">
                                            {previewData.toKeep}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Mantidas
                                        </p>
                                    </div>
                                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-center">
                                        <XCircle className="w-5 h-5 text-red-500 mx-auto" />
                                        <p className="text-2xl font-bold text-red-500 mt-1">
                                            {previewData.toCancel}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Excluídas
                                        </p>
                                    </div>
                                </div>

                                {/* Lista de sessões a cancelar */}
                                {previewData.toCancel > 0 && previewData.cancelDetails.length > 0 && (
                                    <div className="max-h-32 overflow-y-auto space-y-1 p-2 rounded-lg bg-surface-muted">
                                        <p className="text-xs font-medium text-muted-foreground mb-2">
                                            Sessões que serão excluídas:
                                        </p>
                                        {previewData.cancelDetails.map((s) => {
                                            const date = new Date(s.date + "T12:00:00");
                                            const dayName = WEEKDAYS_PT[date.getDay()];
                                            return (
                                                <div
                                                    key={s.id}
                                                    className="flex items-center gap-2 text-xs text-red-500"
                                                >
                                                    <Calendar className="w-3 h-3" />
                                                    <span>
                                                        {dayName}, {date.toLocaleDateString("pt-BR")}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </>
                        ) : null}
                    </div>

                    {/* Footer */}
                    {!loading && previewData && (
                        <div className="flex items-center justify-between gap-2 p-4 border-t border-border-subtle bg-surface-muted/30">
                            <Button variant="outline" onClick={handleSkip} disabled={confirming}>
                                Manter sessões
                            </Button>
                            <Button
                                onClick={handleConfirm}
                                disabled={confirming || previewData.toCancel === 0}
                                className="gap-2"
                                variant={previewData.toCancel > 0 ? "danger" : undefined}
                            >
                                {confirming ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <RefreshCw className="w-4 h-4" />
                                )}
                                {confirming ? "Excluindo..." : `Excluir ${previewData.toCancel} sessões`}
                            </Button>
                        </div>
                    )}
                    {!loading && previewError && (
                        <div className="flex items-center justify-between gap-2 border-t border-border-subtle bg-surface-muted/30 p-4">
                            <Button variant="outline" onClick={onClose}>Manter sessões</Button>
                            <Button onClick={loadPreview}>Tentar novamente</Button>
                        </div>
                    )}
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}

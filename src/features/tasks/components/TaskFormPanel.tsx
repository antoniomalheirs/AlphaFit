// src/features/tasks/components/TaskFormPanel.tsx
"use client";

import { FormEvent, useCallback, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { useClientTasksContext } from "./ClientTasksTabsController";
import { createClientTask, updateClientTask } from "@/features/tasks/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import ClientSelectionEmptyState from "@/features/clients/components/ClientSelectionEmptyState";
import { useOnlineStatus } from "@/hooks/useOffline";
import {
    TrainingType,
    TRAINING_TYPE_LABELS,
    TRAINING_TYPE_EMOJI,
    TRAINING_TYPES,
} from "@/lib/trainingTypes";
import { WEEK_DAYS, type DayKey } from "@/features/tasks/types";

const SyncSessionsModal = dynamic(() => import("@/features/tasks/components/SyncSessionsModal"), { ssr: false });

const TRAINING_TYPE_CHIP_CLASSES: Record<TrainingType, string> = {
    COSTAS: "badge-muscle-costas",
    PEITO: "badge-muscle-peito",
    PERNAS: "badge-muscle-pernas",
    OMBRO: "badge-muscle-ombro",
    BRACOS: "badge-muscle-bracos",
    CORE: "badge-muscle-core",
    CARDIO: "badge-muscle-cardio",
    CORPO_TODO: "badge-muscle-corpo-todo",
    GERAL: "badge-muscle-geral",
};

type FormState = {
    title: string;
    description: string;
    daysOfWeek: DayKey[];
    trainingType: TrainingType;
};

export default function TaskFormPanel() {
    const { selectedClient, triggerRefresh, setActiveTab, editingTask, setEditingTask } = useClientTasksContext();
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();

    const [form, setForm] = useState<FormState>({
        title: "",
        description: "",
        daysOfWeek: [],
        trainingType: "GERAL",
    });
    const [saving, setSaving] = useState(false);
    const [keyboardInset, setKeyboardInset] = useState(0);

    // Estado para modal de sincronização de sessões
    const [syncModalOpen, setSyncModalOpen] = useState(false);
    const [pendingNewDays, setPendingNewDays] = useState<DayKey[]>([]);

    // Preencher form quando editingTask mudar
    const resetForm = useCallback(() => {
        setForm({
            title: "",
            description: "",
            daysOfWeek: [],
            trainingType: "GERAL",
        });
    }, []);

    const handleCancel = () => {
        resetForm();
        setEditingTask(null);
        setSyncModalOpen(false);
        setPendingNewDays([]);
        setActiveTab("tasks");
    };

    useEffect(() => {
        if (editingTask) {
            setForm({
                title: editingTask.title || "",
                description: editingTask.description || "",
                daysOfWeek: Array.isArray(editingTask.daysOfWeek) ? (editingTask.daysOfWeek as DayKey[]) : [],
                trainingType: (editingTask.trainingType as TrainingType) || "GERAL",
            });
        } else {
            resetForm();
        }
    }, [editingTask, resetForm]);

    useEffect(() => {
        const viewport = window.visualViewport;
        if (!viewport) return;

        const updateKeyboardInset = () => {
            const inset = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
            setKeyboardInset(inset > 120 ? inset : 0);
        };

        viewport.addEventListener("resize", updateKeyboardInset);
        window.addEventListener("resize", updateKeyboardInset);
        return () => {
            viewport.removeEventListener("resize", updateKeyboardInset);
            window.removeEventListener("resize", updateKeyboardInset);
        };
    }, []);

    const toggleDay = (day: DayKey) => {
        setForm((prev) => ({
            ...prev,
            daysOfWeek: prev.daysOfWeek.includes(day)
                ? prev.daysOfWeek.filter((d) => d !== day)
                : [...prev.daysOfWeek, day],
        }));
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();

        if (!selectedClient) {
            showToast({ variant: "error", description: "Nenhum cliente selecionado." });
            return;
        }

        if (!form.title.trim()) {
            showToast({ variant: "error", description: "Informe um título para a tarefa." });
            return;
        }

        setSaving(true);
        try {
            if (editingTask) {
                // Verificar se os dias foram alterados
                const originalDays = Array.isArray(editingTask.daysOfWeek)
                    ? (editingTask.daysOfWeek as DayKey[]).sort().join(',')
                    : '';
                const newDays = [...form.daysOfWeek].sort().join(',');
                const daysChanged = originalDays !== newDays;

                // Atualizar tarefa existente
                await updateClientTask(editingTask.id, {
                    title: form.title.trim(),
                    description: form.description.trim() || null,
                    trainingType: form.trainingType,
                    daysOfWeek: form.daysOfWeek,
                });

                // Se dias foram alterados, mostrar modal de sincronização
                if (daysChanged) {
                    setPendingNewDays(form.daysOfWeek);
                    setSyncModalOpen(true);
                } else {
                    showToast({ variant: "success", description: "Tarefa atualizada com sucesso!" });
                    resetForm();
                    setEditingTask(null);
                    triggerRefresh();
                    setActiveTab("tasks");
                }
            } else {
                // Criar nova tarefa
                await createClientTask({
                    clientId: selectedClient.id,
                    title: form.title.trim(),
                    description: form.description.trim() || null,
                    trainingType: form.trainingType,
                    daysOfWeek: form.daysOfWeek,
                });
                showToast({ variant: "success", description: "Tarefa criada com sucesso!" });
                resetForm();
                setEditingTask(null);
                triggerRefresh();
                setActiveTab("tasks");
            }
        } catch (err) {
            console.error("Erro ao salvar tarefa:", err);
            showToast({ variant: "error", description: "Erro ao salvar tarefa." });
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
                id="client-task-form"
                onSubmit={handleSubmit}
                className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm lg:space-y-6 lg:rounded-3xl lg:p-8 lg:shadow-lg"
            >
                {/* Header */}
                <div className="border-b border-border-subtle pb-4 lg:space-y-2 lg:pb-6">
                    <h2 className="compact-heading lg:hidden">
                        Detalhes da tarefa
                    </h2>
                    <h2 className="hidden text-xl font-semibold text-foreground lg:block">
                        Nova Tarefa para {selectedClient.name.split(" ")[0]}
                    </h2>
                    <p className="hidden text-sm text-muted-foreground lg:block">
                        Defina o título, tipo de treino e os dias da semana em que o cliente deve cumprir esta tarefa.
                    </p>
                </div>

                {/* Title */}
                <div className="space-y-1.5 lg:space-y-2">
                    <label htmlFor="task-title" className="text-sm font-medium text-foreground">
                        Título da tarefa *
                    </label>
                    <Input
                        id="task-title"
                        value={form.title}
                        onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                        placeholder="Ex.: Treino Peito/Tríceps"
                        className="h-11 text-base lg:h-12"
                        required
                    />
                </div>

                {/* Training Type */}
                <div className="space-y-2 lg:space-y-3">
                    <p id="training-type-label" className="text-sm font-medium text-foreground">
                        Tipo de treino
                    </p>
                    <div role="group" aria-labelledby="training-type-label" className="flex flex-wrap gap-2">
                        {TRAINING_TYPES.map((tt) => {
                            const isActive = form.trainingType === tt;
                            return (
                                <button
                                    key={tt}
                                    type="button"
                                    onClick={() => setForm((prev) => ({ ...prev, trainingType: tt }))}
                                    aria-pressed={isActive}
                                    className={`badge min-h-11 gap-1.5 text-sm py-2 px-3 cursor-pointer transition-all lg:min-h-0 ${isActive
                                        ? `${TRAINING_TYPE_CHIP_CLASSES[tt]} ring-2 ring-primary/60 shadow-md`
                                        : "border-border-subtle bg-surface-muted text-muted-foreground hover:border-primary/40"
                                        }`}
                                >
                                    <span>{TRAINING_TYPE_EMOJI[tt]}</span>
                                    <span>{TRAINING_TYPE_LABELS[tt]}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Days of Week */}
                <div className="space-y-2 lg:space-y-3">
                    <p id="training-days-label" className="text-sm font-medium text-foreground">
                        Dias da semana
                    </p>
                    <div role="group" aria-labelledby="training-days-label" className="flex flex-wrap gap-2">
                        {WEEK_DAYS.map((day) => {
                            const isActive = form.daysOfWeek.includes(day.key);
                            return (
                                <button
                                    key={day.key}
                                    type="button"
                                    onClick={() => toggleDay(day.key)}
                                    aria-pressed={isActive}
                                    className={`badge min-h-11 text-sm py-2 px-4 cursor-pointer transition-all lg:min-h-0 ${isActive
                                        ? "border-primary bg-primary/10 text-primary-foreground ring-2 ring-primary/40"
                                        : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                                        }`}
                                >
                                    {day.label}
                                </button>
                            );
                        })}
                    </div>
                    {form.daysOfWeek.length === 0 && (
                        <p className="text-xs text-amber-500">
                            Nenhum dia selecionado - a tarefa ficará sem dia específico.
                        </p>
                    )}
                </div>

                {/* Description */}
                <div className="space-y-1.5 lg:space-y-2">
                    <label htmlFor="task-description" className="text-sm font-medium text-foreground">
                        Descrição (opcional)
                    </label>
                    <Textarea
                        id="task-description"
                        value={form.description}
                        onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                        rows={4}
                        placeholder="Instruções extras, carga sugerida, observações, etc."
                        className="text-base"
                    />
                </div>

                {/* Actions */}
                <div
                    aria-hidden={keyboardInset > 0}
                    className={`flex flex-col-reverse gap-2 border-t border-border-subtle pt-3 sm:flex-row sm:justify-end lg:items-center lg:gap-3 lg:pt-4 ${keyboardInset > 0 ? "invisible" : ""}`}
                >
                    <Button
                        type="button"
                        variant="outline"
                        onClick={handleCancel}
                        className="min-h-11 w-full sm:w-auto"
                    >
                        Cancelar
                    </Button>
                    <Button type="submit" disabled={saving || !isOnline} className="min-h-11 w-full px-4 sm:w-auto lg:px-8">
                        {!isOnline ? "Offline" : saving ? "Salvando..." : editingTask ? "Atualizar Tarefa" : "Criar Tarefa"}
                    </Button>
                </div>
            </form>

            {keyboardInset > 0 && typeof document !== "undefined" && createPortal(
                <div
                    className="fixed inset-x-0 z-[100] border-t border-border-subtle bg-surface/95 px-4 py-2 shadow-xl backdrop-blur"
                    style={{ bottom: `calc(${keyboardInset}px + env(safe-area-inset-bottom, 0px) + 0.5rem)` }}
                >
                    <div className="mx-auto flex w-full max-w-2xl gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleCancel}
                            className="min-h-11 flex-1"
                        >
                            Cancelar
                        </Button>
                        <Button
                            type="submit"
                            form="client-task-form"
                            disabled={saving || !isOnline}
                            className="min-h-11 flex-1 px-4"
                        >
                            {!isOnline ? "Offline" : saving ? "Salvando..." : editingTask ? "Atualizar Tarefa" : "Criar Tarefa"}
                        </Button>
                    </div>
                </div>,
                document.body
            )}

            {/* Modal de sincronização de sessões */}
            {editingTask && (
                <SyncSessionsModal
                    isOpen={syncModalOpen}
                    onClose={() => {
                        setSyncModalOpen(false);
                        showToast({ variant: "success", description: "Tarefa atualizada; sessões futuras mantidas." });
                        resetForm();
                        setEditingTask(null);
                        setPendingNewDays([]);
                        triggerRefresh();
                        setActiveTab("tasks");
                    }}
                    onSuccess={() => {
                        setSyncModalOpen(false);
                        resetForm();
                        setEditingTask(null);
                        setPendingNewDays([]);
                        triggerRefresh();
                        setActiveTab("tasks");
                    }}
                    taskId={editingTask.id}
                    taskTitle={editingTask.title || ''}
                    newDaysOfWeek={pendingNewDays}
                />
            )}
        </motion.div>
    );
}

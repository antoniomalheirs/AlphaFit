// src/features/tasks/components/GenerateSessionsModal.tsx
"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Wand2, Calendar, Clock, Users, Loader2, AlertCircle, Trash2, ChevronLeft, CheckCircle2, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { generateSessions, previewSessions, type PreviewSession } from "@/features/tasks/sessionsApi";
import { TRAINING_TYPE_EMOJI, TRAINING_TYPE_LABELS, TrainingType } from "@/lib/trainingTypes";
import { listClientTasks } from "@/features/tasks/api";
import { type ClientTask } from "@/features/tasks/types";

type Client = {
    id: number;
    name: string;
};

type ClientTaskOption = {
    id: number;
    title: string | null;
    trainingType: string | null | undefined;
};

type GenerateSessionsModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    clients: Client[];
};

const PERIOD_OPTIONS = [
    { value: 1, label: "1 semana" },
    { value: 2, label: "2 semanas" },
    { value: 4, label: "4 semanas" },
    { value: 8, label: "8 semanas" },
    { value: 12, label: "12 semanas" },
];

const TIME_PRESETS = [
    { value: "06:00", label: "6h (Manhã cedo)" },
    { value: "09:00", label: "9h (Manhã)" },
    { value: "12:00", label: "12h (Almoço)" },
    { value: "14:00", label: "14h (Tarde)" },
    { value: "18:00", label: "18h (Fim do dia)" },
    { value: "20:00", label: "20h (Noite)" },
];

const WEEKDAYS_PT: Record<number, string> = {
    0: "Dom",
    1: "Seg",
    2: "Ter",
    3: "Qua",
    4: "Qui",
    5: "Sex",
    6: "Sáb",
};

type Step = "configure" | "preview";

export default function GenerateSessionsModal({
    isOpen,
    onClose,
    onSuccess,
    clients,
}: GenerateSessionsModalProps) {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [step, setStep] = useState<Step>("configure");

    // Form state
    const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
    const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
    const [clientTasks, setClientTasks] = useState<ClientTaskOption[]>([]);
    const [loadingTasks, setLoadingTasks] = useState(false);
    const [weeksAhead, setWeeksAhead] = useState(4);
    const [defaultTime, setDefaultTime] = useState("09:00");

    // Buscar tarefas quando cliente é selecionado
    useEffect(() => {
        if (selectedClientId) {
            setLoadingTasks(true);
            setSelectedTaskId(null);
            listClientTasks(selectedClientId)
                .then((tasks: ClientTask[]) => {
                    setClientTasks(tasks.map((t: ClientTask) => ({
                        id: t.id,
                        title: t.title ?? null,
                        trainingType: t.trainingType ?? null,
                    })));
                })
                .catch(() => {
                    setClientTasks([]);
                })
                .finally(() => {
                    setLoadingTasks(false);
                });
        } else {
            setClientTasks([]);
            setSelectedTaskId(null);
        }
    }, [selectedClientId]);

    // Preview state
    const [previewData, setPreviewData] = useState<PreviewSession[]>([]);
    const [excludedDates, setExcludedDates] = useState<Set<string>>(new Set());

    const handlePreview = async () => {
        setLoading(true);
        try {
            const result = await previewSessions({
                weeksAhead,
                clientId: selectedClientId || undefined,
                taskId: selectedTaskId || undefined,
                defaultTime,
            });

            setPreviewData(result.sessions);
            setExcludedDates(new Set());
            setStep("preview");
        } catch (error: unknown) {
            showToast({
                variant: "error",
                title: "Erro ao carregar preview",
                description: error instanceof Error ? error.message : "Tente novamente",
            });
        } finally {
            setLoading(false);
        }
    };

    const handleRemoveSession = (dateISO: string) => {
        setExcludedDates(prev => {
            const next = new Set(prev);
            if (next.has(dateISO)) {
                next.delete(dateISO);
            } else {
                next.add(dateISO);
            }
            return next;
        });
    };

    const handleConfirm = async () => {
        setLoading(true);
        try {
            const result = await generateSessions({
                weeksAhead,
                clientId: selectedClientId || undefined,
                taskId: selectedTaskId || undefined,
                defaultTime,
                excludeDates: Array.from(excludedDates),
            });

            showToast({
                variant: "success",
                title: "✅ Sessões geradas!",
                description: result.message,
            });

            onSuccess();
            handleReset();
            onClose();
        } catch (error: unknown) {
            showToast({
                variant: "error",
                title: "Erro ao gerar sessões",
                description: error instanceof Error ? error.message : "Tente novamente",
            });
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        setStep("configure");
        setPreviewData([]);
        setExcludedDates(new Set());
    };

    const handleClose = () => {
        handleReset();
        onClose();
    };

    const handleBack = () => {
        setStep("configure");
    };

    const filteredSessions = previewData.filter(s => !s.alreadyExists && !excludedDates.has(s.dateISO || ""));
    const existingSessions = previewData.filter(s => s.alreadyExists);
    const removedCount = excludedDates.size;

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60"
                onClick={(e) => e.target === e.currentTarget && handleClose()}
            >
                <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="generate-sessions-title"
                    className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-2xl"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-4 border-b border-border-subtle bg-gradient-to-r from-primary/10 to-accent/10">
                        <div className="flex items-center gap-3">
                            {step === "preview" && (
                                <button
                                    type="button"
                                    onClick={handleBack}
                                    aria-label="Voltar para configuração"
                                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    <ChevronLeft className="w-5 h-5 text-muted-foreground" />
                                </button>
                            )}
                            <div className="p-2 rounded-lg bg-primary/20">
                                {step === "configure" ? (
                                    <Wand2 className="w-5 h-5 text-primary" />
                                ) : (
                                    <Eye className="w-5 h-5 text-primary" />
                                )}
                            </div>
                            <h2 id="generate-sessions-title" className="text-lg font-semibold text-foreground">
                                {step === "configure" ? "Gerar Sessões" : "Preview das Sessões"}
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={handleClose}
                            aria-label="Fechar geração de sessões"
                            className="inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            <X className="w-5 h-5 text-muted-foreground" />
                        </button>
                    </div>

                    {/* Content */}
                    <AnimatePresence mode="wait">
                        {step === "configure" ? (
                            <motion.div
                                key="configure"
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                className="min-h-0 flex-1 overflow-y-auto p-4 space-y-5"
                            >
                                {/* Cliente */}
                                <div className="space-y-2">
                                    <label htmlFor="generate-client" className="text-sm font-medium text-foreground flex items-center gap-2">
                                        <Users className="w-4 h-4 text-muted-foreground" />
                                        Cliente
                                    </label>
                                    <select
                                        id="generate-client"
                                        value={selectedClientId || ""}
                                        onChange={(e) => setSelectedClientId(e.target.value ? Number(e.target.value) : null)}
                                        className="w-full h-10 px-3 rounded-lg border border-border-subtle bg-surface text-foreground"
                                    >
                                        <option value="">Todos os clientes</option>
                                        {clients.map((client) => (
                                            <option key={client.id} value={client.id}>
                                                {client.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Tarefa (aparece quando cliente é selecionado) */}
                                {selectedClientId && (
                                    <div className="space-y-2">
                                        <label htmlFor="generate-task" className="text-sm font-medium text-foreground flex items-center gap-2">
                                            <Wand2 className="w-4 h-4 text-muted-foreground" />
                                            Tarefa
                                        </label>
                                        <select
                                            id="generate-task"
                                            value={selectedTaskId || ""}
                                            onChange={(e) => setSelectedTaskId(e.target.value ? Number(e.target.value) : null)}
                                            disabled={loadingTasks}
                                            className="w-full h-10 px-3 rounded-lg border border-border-subtle bg-surface text-foreground disabled:opacity-50"
                                        >
                                            <option value="">Todas as tarefas</option>
                                            {clientTasks.map((task) => (
                                                <option key={task.id} value={task.id}>
                                                    {task.title || "Sem título"} {task.trainingType ? `(${TRAINING_TYPE_LABELS[task.trainingType as TrainingType] || task.trainingType})` : ""}
                                                </option>
                                            ))}
                                        </select>
                                        {loadingTasks && (
                                            <p className="text-xs text-muted-foreground">Carregando tarefas...</p>
                                        )}
                                    </div>
                                )}

                                {/* Período */}
                                <div className="space-y-2">
                                    <span className="text-sm font-medium text-foreground flex items-center gap-2">
                                        <Calendar className="w-4 h-4 text-muted-foreground" />
                                        Período
                                    </span>
                                    <div role="group" aria-label="Período de geração das sessões" className="flex flex-wrap gap-2">
                                        {PERIOD_OPTIONS.map((option) => (
                                            <button
                                                key={option.value}
                                                type="button"
                                                onClick={() => setWeeksAhead(option.value)}
                                                aria-pressed={weeksAhead === option.value}
                                                className={`
                                                    inline-flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary
                                                    ${weeksAhead === option.value
                                                        ? "bg-primary text-primary-foreground"
                                                        : "bg-surface-muted text-muted-foreground hover:bg-surface-muted/80"
                                                    }
                                                `}
                                            >
                                                {option.label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Horário */}
                                <div className="space-y-2">
                                    <span className="text-sm font-medium text-foreground flex items-center gap-2">
                                        <Clock className="w-4 h-4 text-muted-foreground" />
                                        Horário Padrão
                                    </span>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label htmlFor="generate-time-preset" className="text-xs text-muted-foreground">Horário predefinido</label>
                                            <select
                                                id="generate-time-preset"
                                                value={defaultTime}
                                                onChange={(e) => setDefaultTime(e.target.value)}
                                                className="h-11 w-full rounded-lg border border-border-subtle bg-surface px-3 text-foreground"
                                            >
                                                {TIME_PRESETS.map((preset) => (
                                                    <option key={preset.value} value={preset.value}>
                                                        {preset.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="space-y-1">
                                            <label htmlFor="generate-custom-time" className="text-xs text-muted-foreground">Ou ajuste o horário</label>
                                            <Input
                                                id="generate-custom-time"
                                                type="time"
                                                value={defaultTime}
                                                onChange={(e) => setDefaultTime(e.target.value)}
                                                className="h-11 w-full"
                                            />
                                        </div>
                                    </div>
                                </div>
                            </motion.div>
                        ) : (
                            <motion.div
                                key="preview"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 20 }}
                                className="min-h-0 flex-1 overflow-y-auto p-4 space-y-4"
                            >
                                {/* Summary */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between p-3 rounded-lg bg-surface-muted">
                                        <div className="text-sm">
                                            <span className="font-medium text-foreground">
                                                {filteredSessions.length} {filteredSessions.length === 1 ? "sessão nova será criada" : "sessões novas serão criadas"}
                                            </span>
                                        </div>
                                        {removedCount > 0 && (
                                            <span className="text-xs text-amber-500">
                                                {removedCount} {removedCount === 1 ? "removida" : "removidas"}
                                            </span>
                                        )}
                                    </div>
                                    {existingSessions.length > 0 && (
                                        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/20 text-sm">
                                            <span className="text-blue-500">✓</span>
                                            <span className="text-blue-600">
                                                {existingSessions.length} {existingSessions.length === 1 ? "sessão já existe" : "sessões já existem"}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Sessions list */}
                                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                                    {previewData.map((session, idx) => {
                                        const isExcluded = excludedDates.has(session.dateISO || "");
                                        const isExisting = session.alreadyExists;
                                        const date = new Date(session.scheduledAt);
                                        const dayOfWeek = WEEKDAYS_PT[date.getDay()];

                                        return (
                                            <motion.div
                                                key={`${session.clientTaskId}-${session.dateISO}`}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: isExcluded || isExisting ? 0.5 : 1, y: 0 }}
                                                transition={{ delay: idx * 0.02 }}
                                                className={`
                                                    flex items-center justify-between p-3 rounded-lg border transition-all
                                                    ${isExisting
                                                        ? "bg-blue-500/5 border-blue-500/20"
                                                        : isExcluded
                                                            ? "bg-surface-muted/50 border-border-subtle line-through"
                                                            : "bg-surface border-border-subtle hover:border-primary/50"
                                                    }
                                                `}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <span className="text-lg">
                                                        {TRAINING_TYPE_EMOJI[session.trainingType as TrainingType] || "💪"}
                                                    </span>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="text-sm font-medium text-foreground">
                                                                {session.taskTitle}
                                                            </p>
                                                            {isExisting && (
                                                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-600">
                                                                    já existe
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-muted-foreground">
                                                            {dayOfWeek} {date.toLocaleDateString("pt-BR")} às {date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                                                            {session.clientName && ` • ${session.clientName}`}
                                                        </p>
                                                    </div>
                                                </div>
                                                {!isExisting && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveSession(session.dateISO || "")}
                                                        aria-label={isExcluded ? `Restaurar sessão de ${date.toLocaleDateString("pt-BR")}` : `Remover sessão de ${date.toLocaleDateString("pt-BR")}`}
                                                        className={`inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isExcluded
                                                                ? "text-green-500 hover:bg-green-500/10"
                                                                : "text-red-500 hover:bg-red-500/10"
                                                            }
                                                        `}
                                                        title={isExcluded ? "Restaurar sessão" : "Remover sessão"}
                                                    >
                                                        {isExcluded ? (
                                                            <CheckCircle2 className="w-4 h-4" />
                                                        ) : (
                                                            <Trash2 className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                )}
                                            </motion.div>
                                        );
                                    })}

                                    {previewData.length === 0 && (
                                        <div className="text-center py-8 text-muted-foreground">
                                            <AlertCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                            <p>Nenhuma sessão prevista neste período.</p>
                                            <p className="text-xs mt-1">Confira se há treinos cadastrados com dias definidos para os filtros escolhidos.</p>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Footer */}
                    <div className="flex items-center justify-between gap-2 border-t border-border-subtle bg-surface-muted/30 p-4">
                        <div className="text-xs text-muted-foreground">
                            {step === "configure"
                                ? "Próximo: visualizar sessões"
                                : `${filteredSessions.length} ${filteredSessions.length === 1 ? "sessão" : "sessões"}`
                            }
                        </div>
                        <div className="flex gap-2">
                            <Button variant="outline" onClick={handleClose} disabled={loading}>
                                Cancelar
                            </Button>
                            {step === "configure" ? (
                                <Button
                                    onClick={handlePreview}
                                    disabled={loading}
                                    className="gap-2"
                                >
                                    {loading ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <Eye className="w-4 h-4" />
                                    )}
                                    {loading ? "Carregando..." : "Ver Preview"}
                                </Button>
                            ) : (
                                <Button
                                    onClick={handleConfirm}
                                    disabled={loading || filteredSessions.length === 0}
                                    className="gap-2"
                                >
                                    {loading ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <CheckCircle2 className="w-4 h-4" />
                                    )}
                                    {loading ? "Gerando..." : `Confirmar (${filteredSessions.length})`}
                                </Button>
                            )}
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
}

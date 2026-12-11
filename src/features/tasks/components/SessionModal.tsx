// src/features/tasks/components/SessionModal.tsx
"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, Clock, FileText, Save, Trash2, CheckCircle2, XCircle, Dumbbell } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
    TrainingSession,
    SessionStatus,
    SESSION_STATUS_LABELS,
    SESSION_STATUS_COLORS,
    SESSION_STATUSES,
    ClientTask,
} from "@/features/tasks/types";
import { TRAINING_TYPE_LABELS, TRAINING_TYPE_EMOJI, TrainingType } from "@/lib/trainingTypes";
import { listTaskExercises } from "@/features/tasks/exercisesApi";
import { listClientTasks } from "@/features/tasks/api";

type SessionModalProps = {
    isOpen: boolean;
    onClose: () => void;
    onSave: () => void;
    session?: TrainingSession | null;
    task?: ClientTask | null;
    clientId?: number;
    defaultDate?: Date;
    mode: "create" | "edit" | "view";
    userRole?: "ADMIN" | "PROVIDER" | "CLIENT"; // Role do usuário para controle de permissões
};

export default function SessionModal({
    isOpen,
    onClose,
    onSave,
    session,
    task,
    clientId,
    defaultDate,
    mode,
    userRole = "CLIENT",
}: SessionModalProps) {
    const { showToast } = useToast();
    const [loading, setLoading] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

    // CLIENT só pode visualizar e completar, não pode editar outros campos
    const isClient = userRole === "CLIENT";
    const canEdit = !isClient && mode !== "view";
    const canDelete = !isClient && mode === "edit";
    // Apenas CLIENTs podem usar os botões de Concluir/Pular (para sessões agendadas)
    const canComplete = isClient && session?.status === "SCHEDULED";

    // Form state
    const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
    const [scheduledDate, setScheduledDate] = useState("");
    const [scheduledTime, setScheduledTime] = useState("09:00");
    const [notes, setNotes] = useState("");
    const [status, setStatus] = useState<SessionStatus>("SCHEDULED");
    const [durationMinutes, setDurationMinutes] = useState("");
    const [sessionExercises, setSessionExercises] = useState<NonNullable<TrainingSession["exercises"]>>([]);
    const [loadingSessionExercises, setLoadingSessionExercises] = useState(false);

    // Tasks disponíveis para seleção
    const [tasks, setTasks] = useState<ClientTask[]>([]);
    const [loadingTasks, setLoadingTasks] = useState(false);

    // Load tasks quando abre o modal em modo create
    useEffect(() => {
        if (isOpen && mode === "create" && clientId) {
            setLoadingTasks(true);
            listClientTasks(clientId)
                .then(setTasks)
                .catch((err) => console.error("Erro ao carregar tarefas:", err))
                .finally(() => setLoadingTasks(false));
        }
    }, [isOpen, mode, clientId]);

    useEffect(() => {
        if (!isOpen || !session) {
            setSessionExercises([]);
            setLoadingSessionExercises(false);
            return;
        }

        if (session.exercises) {
            setSessionExercises(session.exercises);
            setLoadingSessionExercises(false);
            return;
        }

        let cancelled = false;
        setLoadingSessionExercises(true);
        listTaskExercises(session.clientTaskId)
            .then((exercises) => {
                if (cancelled) return;
                setSessionExercises(exercises.map((exercise) => ({
                    id: exercise.id,
                    name: exercise.customName || exercise.template?.name || "Exercício",
                    sets: exercise.sets,
                    reps: exercise.repsMin === exercise.repsMax
                        ? String(exercise.repsMin)
                        : `${exercise.repsMin}-${exercise.repsMax}`,
                    templateName: exercise.template?.name,
                })));
            })
            .catch((error) => {
                if (!cancelled) console.error("Erro ao carregar exercícios da sessão:", error);
            })
            .finally(() => {
                if (!cancelled) setLoadingSessionExercises(false);
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen, session]);

    // Preencher form quando session muda
    useEffect(() => {
        if (session) {
            setSelectedTaskId(session.clientTaskId);
            const date = new Date(session.scheduledAt);
            setScheduledDate(date.toISOString().split("T")[0]);
            setScheduledTime(date.toTimeString().slice(0, 5));
            setNotes(session.notes || "");
            setStatus(session.status);
            setDurationMinutes(session.durationMinutes?.toString() || "");
        } else {
            // Reset para criar nova
            setSelectedTaskId(task?.id || null);
            const date = defaultDate || new Date();
            setScheduledDate(date.toISOString().split("T")[0]);
            setScheduledTime("09:00");
            setNotes("");
            setStatus("SCHEDULED");
            setDurationMinutes("");
        }
    }, [session, task, defaultDate]);

    const handleSave = async () => {
        if (!selectedTaskId) {
            showToast({ variant: "error", description: "Selecione uma tarefa" });
            return;
        }
        if (!scheduledDate) {
            showToast({ variant: "error", description: "Selecione uma data" });
            return;
        }

        setLoading(true);
        try {
            const scheduledAt = new Date(`${scheduledDate}T${scheduledTime}:00`);

            if (mode === "create") {
                await fetch("/api/training-sessions", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        clientTaskId: selectedTaskId,
                        scheduledAt: scheduledAt.toISOString(),
                        notes: notes || null,
                    }),
                });
                showToast({ variant: "success", description: "Sessão agendada com sucesso!" });
            } else {
                await fetch(`/api/training-sessions/${session?.id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        scheduledAt: scheduledAt.toISOString(),
                        notes: notes || null,
                        status,
                        durationMinutes: durationMinutes ? Number(durationMinutes) : null,
                    }),
                });
                showToast({ variant: "success", description: "Sessão atualizada!" });
            }

            onSave();
            onClose();
        } catch (error) {
            console.error("Erro ao salvar sessão:", error);
            showToast({ variant: "error", description: "Erro ao salvar sessão" });
        } finally {
            setLoading(false);
        }
    };

    const handleComplete = async () => {
        if (!session) return;

        // Duração é obrigatória ao completar
        if (!durationMinutes || Number(durationMinutes) <= 0) {
            showToast({ variant: "error", description: "Informe a duração do treino (em minutos)" });
            return;
        }

        setLoading(true);
        try {
            const response = await fetch(`/api/training-sessions/${session.id}?action=complete`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    durationMinutes: Number(durationMinutes),
                    notes: notes || null,
                }),
            });

            const data = await response.json();

            if (data.gamification) {
                // Mostrar toast de gamification
                const { streak, newBadges, xp } = data.gamification;
                let message = "Treino concluído! 🎉";
                if (streak?.isNew) {
                    message += ` 🔥 ${streak.current} dias seguidos!`;
                }
                if (xp?.leveledUp) {
                    message += ` ⬆️ Subiu para ${xp.levelTitle}!`;
                }
                if (newBadges?.length > 0) {
                    message += ` 🏆 Nova conquista!`;
                }
                showToast({ variant: "success", description: message });
            } else {
                showToast({ variant: "success", description: "Treino concluído! 🎉" });
            }

            onSave();
            onClose();
        } catch (error) {
            console.error("Erro ao completar sessão:", error);
            showToast({ variant: "error", description: "Erro ao completar treino" });
        } finally {
            setLoading(false);
        }
    };

    // Função para pular treino (CLIENT e PROVIDER podem usar)
    const handleSkip = async () => {
        if (!session) return;

        setLoading(true);
        try {
            await fetch(`/api/training-sessions/${session.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    status: "SKIPPED",
                    notes: notes || null,
                }),
            });

            showToast({ variant: "warning", description: "Treino marcado como pulado" });
            onSave();
            onClose();
        } catch (error) {
            console.error("Erro ao pular sessão:", error);
            showToast({ variant: "error", description: "Erro ao pular treino" });
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!session) return;

        setDeleting(true);
        try {
            await fetch(`/api/training-sessions/${session.id}`, { method: "DELETE" });
            showToast({ variant: "success", description: "Sessão excluída" });
            onSave();
            onClose();
        } catch (error) {
            console.error("Erro ao excluir sessão:", error);
            showToast({ variant: "error", description: "Erro ao excluir sessão" });
        } finally {
            setDeleting(false);
        }
    };

    if (!isOpen) return null;

    const selectedTask = task || tasks.find((t) => t.id === selectedTaskId);

    return (
        <>
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60"
                onClick={(e) => e.target === e.currentTarget && onClose()}
            >
                <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="w-full max-w-lg bg-surface border border-border-subtle rounded-2xl shadow-2xl overflow-hidden"
                >
                    {/* Header */}
                    <div className="flex items-center justify-between p-4 border-b border-border-subtle">
                        <h2 className="text-lg font-semibold text-foreground">
                            {mode === "create" ? "Agendar Treino" : mode === "edit" ? "Editar Sessão" : "Detalhes"}
                        </h2>
                        <button
                            onClick={onClose}
                            className="p-1 rounded-lg hover:bg-surface-muted transition-colors"
                        >
                            <X className="w-5 h-5 text-muted-foreground" />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
                        {/* Seleção de Tarefa */}
                        {mode === "create" && !task && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-foreground">
                                    Treino *
                                </label>
                                {loadingTasks ? (
                                    <div className="text-sm text-muted-foreground">Carregando...</div>
                                ) : tasks.length === 0 ? (
                                    <div className="text-sm text-amber-500">
                                        Nenhum treino encontrado. Crie um treino primeiro.
                                    </div>
                                ) : (
                                    <select
                                        value={selectedTaskId || ""}
                                        onChange={(e) => setSelectedTaskId(Number(e.target.value))}
                                        className="w-full h-10 px-3 rounded-lg border border-border-subtle bg-surface text-foreground"
                                    >
                                        <option value="">Selecione um treino</option>
                                        {tasks.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {TRAINING_TYPE_EMOJI[t.trainingType as TrainingType] || "💪"}{" "}
                                                {t.title}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>
                        )}

                        {/* Tarefa selecionada */}
                        {selectedTask && (
                            <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
                                <div className="flex items-center gap-2">
                                    <span className="text-lg">
                                        {TRAINING_TYPE_EMOJI[selectedTask.trainingType as TrainingType] || "💪"}
                                    </span>
                                    <div>
                                        <p className="font-medium text-foreground">{selectedTask.title}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {TRAINING_TYPE_LABELS[selectedTask.trainingType as TrainingType]}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Exercícios da Tarefa */}
                        {session && (loadingSessionExercises || sessionExercises.length > 0) && (
                            <div className="space-y-2">
                                <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                                    <Dumbbell className="w-4 h-4 text-primary" />
                                    {loadingSessionExercises
                                        ? "Carregando exercícios..."
                                        : `Exercícios do Treino (${sessionExercises.length})`}
                                </div>
                                <div className="space-y-2 max-h-48 overflow-y-auto">
                                    {sessionExercises.map((ex, idx) => (
                                        <div
                                            key={ex.id}
                                            className="flex items-center justify-between p-2 rounded-lg bg-surface-muted/50 border border-border-subtle"
                                        >
                                            <div className="flex items-center gap-2">
                                                <span className="flex items-center justify-center w-6 h-6 rounded-full bg-primary/20 text-primary text-xs font-bold">
                                                    {idx + 1}
                                                </span>
                                                <span className="text-sm font-medium text-foreground">{ex.name}</span>
                                            </div>
                                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-medium">
                                                    {ex.sets} x {ex.reps}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Data e Hora */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-foreground flex items-center gap-1">
                                    <Calendar className="w-4 h-4" />
                                    Data {!isClient && "*"}
                                </label>
                                <Input
                                    type="date"
                                    value={scheduledDate}
                                    onChange={(e) => setScheduledDate(e.target.value)}
                                    disabled={!canEdit}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-foreground flex items-center gap-1">
                                    <Clock className="w-4 h-4" />
                                    Hora
                                </label>
                                <Input
                                    type="time"
                                    value={scheduledTime}
                                    onChange={(e) => setScheduledTime(e.target.value)}
                                    disabled={!canEdit}
                                />
                            </div>
                        </div>

                        {/* Status (apenas para providers/admin em edição) */}
                        {canEdit && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-foreground">Status</label>
                                <div className="flex flex-wrap gap-2">
                                    {SESSION_STATUSES.map((s) => (
                                        <button
                                            key={s}
                                            type="button"
                                            onClick={() => setStatus(s)}
                                            className={`
                        px-3 py-1.5 rounded-lg text-sm font-medium transition-all
                        ${status === s
                                                    ? SESSION_STATUS_COLORS[s]
                                                    : "bg-surface-muted text-muted-foreground hover:bg-surface-muted/80"
                                                }
                      `}
                                        >
                                            {SESSION_STATUS_LABELS[s]}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Duração (em edição ou ao completar) */}
                        {(mode === "edit" || session?.status === "SCHEDULED") && (
                            <div className="space-y-2">
                                <label className="text-sm font-medium text-foreground">
                                    Duração (minutos) *
                                </label>
                                <Input
                                    type="number"
                                    min="1"
                                    max="480"
                                    placeholder="Ex: 60 (obrigatório)"
                                    value={durationMinutes}
                                    onChange={(e) => setDurationMinutes(e.target.value)}
                                    className={!durationMinutes ? "border-amber-500/50" : ""}
                                />
                                {!durationMinutes && canComplete && (
                                    <p className="text-xs text-amber-500">Informe a duração para concluir o treino</p>
                                )}
                            </div>
                        )}

                        {/* Notas */}
                        <div className="space-y-2">
                            <label className="text-sm font-medium text-foreground flex items-center gap-1">
                                <FileText className="w-4 h-4" />
                                Notas
                            </label>
                            <Textarea
                                rows={3}
                                placeholder="Observações sobre este treino..."
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                disabled={mode === "view"}
                            />
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="flex items-center justify-between gap-2 p-4 border-t border-border-subtle bg-surface-muted/30">
                        {/* Botão de excluir (apenas para providers/admin) */}
                        {canDelete && (
                            <Button
                                variant="outline"
                                onClick={() => setConfirmDeleteOpen(true)}
                                disabled={deleting}
                                className="text-red-500 border-red-500/30 hover:bg-red-500/10"
                            >
                                <Trash2 className="w-4 h-4 mr-1" />
                                {deleting ? "Excluindo..." : "Excluir"}
                            </Button>
                        )}

                        <div className="flex items-center gap-2 ml-auto">
                            <Button variant="outline" onClick={onClose}>
                                {mode === "view" ? "Fechar" : "Cancelar"}
                            </Button>

                            {/* Botão de pular (para sessões agendadas - qualquer role) */}
                            {canComplete && (
                                <Button
                                    variant="outline"
                                    onClick={handleSkip}
                                    disabled={loading}
                                    className="text-amber-500 border-amber-500/30 hover:bg-amber-500/10"
                                >
                                    <XCircle className="w-4 h-4 mr-1" />
                                    {loading ? "..." : "Pular Treino"}
                                </Button>
                            )}

                            {/* Botão de completar (para sessões agendadas - qualquer role) */}
                            {canComplete && (
                                <Button
                                    onClick={handleComplete}
                                    disabled={loading || !durationMinutes}
                                    className="bg-green-600 hover:bg-green-700"
                                    title={!durationMinutes ? "Informe a duração para concluir" : ""}
                                >
                                    <CheckCircle2 className="w-4 h-4 mr-1" />
                                    {loading ? "..." : "Concluir Treino"}
                                </Button>
                            )}

                            {/* Botão de salvar (apenas para providers/admin) */}
                            {canEdit && (
                                <Button onClick={handleSave} disabled={loading}>
                                    <Save className="w-4 h-4 mr-1" />
                                    {loading ? "Salvando..." : mode === "create" ? "Agendar" : "Salvar"}
                                </Button>
                            )}
                        </div>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
        <ConfirmDialog
            open={confirmDeleteOpen}
            title="Excluir sessão?"
            description="Esta sessão de treino será removida e não poderá ser recuperada."
            confirmLabel="Excluir sessão"
            busyLabel="Excluindo…"
            busy={deleting}
            onConfirm={handleDelete}
            onCancel={() => setConfirmDeleteOpen(false)}
        />
        </>
    );
}

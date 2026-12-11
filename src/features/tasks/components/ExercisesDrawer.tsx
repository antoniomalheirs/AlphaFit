// src/features/tasks/components/ExercisesDrawer.tsx
"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence, useDragControls, type PanInfo, Reorder } from "framer-motion";
import { X, Plus, GripVertical, Trash2, Edit3 } from "lucide-react";
import { useTaskExercises } from "@/features/tasks/useTaskExercises";
import {
    listExerciseTemplates,
    updateTaskExercise,
    createTaskExercise,
    deleteTaskExercise,
    type TaskExercise,
    type TaskExerciseTemplate,
} from "@/features/tasks/exercisesApi";
import { LoadingState, EmptyState, ErrorState } from "@/components/states/AsyncStates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { SwipeableListItem, PRESET_ACTIONS } from "@/components/ui/SwipeableListItem";
import { useOnlineStatus } from "@/hooks/useOffline";
import {
    TrainingType,
    TRAINING_TYPE_LABELS,
    TRAINING_TYPE_EMOJI,
} from "@/lib/trainingTypes";
import {
    type ExerciseType,
    type DropSetConfig,
    type PyramidConfig,
    createDefaultDropSetConfig,
    createDefaultPyramidConfig,
} from "@/lib/exerciseTypes";
import {
    ExerciseTypeSelector,
    DropSetConfigForm,
    PyramidConfigForm,
    SupersetConfigForm,
} from "./exercise-types";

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

type Props = {
    open: boolean;
    onClose: () => void;
    taskId: number | null;
    taskTitle: string;
    trainingType: TrainingType;
};

type ExerciseFormState = {
    id?: number;
    mode: "manual" | "template";
    templateId?: number;
    customName: string;
    sets: number;
    repsMin: number;
    repsMax: number;
    restSeconds: number;
    tempo?: string;
    loadSuggestion?: string;
    // Novos campos para tipo de exercício
    exerciseType: ExerciseType;
    exerciseTypeConfig: Record<string, unknown> | null;
};

export default function ExercisesDrawer({
    open,
    onClose,
    taskId,
    taskTitle,
    trainingType,
}: Props) {
    const { showToast } = useToast();
    const drawerRef = useRef<HTMLDivElement>(null);
    const exerciseFormDialogRef = useRef<HTMLDivElement>(null);
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const formTriggerRef = useRef<HTMLButtonElement>(null);
    const exerciseNameRef = useRef<HTMLInputElement>(null);
    const isOnline = useOnlineStatus();
    const [exercises, setExercises] = useState<TaskExercise[]>([]);
    const [templates, setTemplates] = useState<TaskExerciseTemplate[]>([]);
    const [templatesLoaded, setTemplatesLoaded] = useState(false);
    const [loadingTemplates, setLoadingTemplates] = useState(false);
    const [showForm, setShowForm] = useState(false);
    const [exerciseForm, setExerciseForm] = useState<ExerciseFormState | null>(null);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null); // Two-click delete confirmation
    const [reorderingId, setReorderingId] = useState<number | null>(null);

    const { exercises: fetchedExercises, hasData, loading, error, refresh } = useTaskExercises(taskId ?? 0);
    const dragControls = useDragControls();
    const [isMobile, setIsMobile] = useState(false);

    // Use compact interaction layout through tablet portrait and narrow split-screen widths.
    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 1024);
        check();
        window.addEventListener("resize", check);
        return () => window.removeEventListener("resize", check);
    }, []);

    useEffect(() => {
        if (!open) return;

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
    }, [open, onClose]);

    const handleDragEnd = useCallback(
        (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
            if (info.offset.x > 100 || info.velocity.x > 500) {
                onClose();
            }
        },
        [onClose]
    );

    useEffect(() => {
        if (!fetchedExercises) return;
        const ordered = [...fetchedExercises].sort((a, b) => a.order - b.order || a.id - b.id);
        setExercises(ordered);
    }, [fetchedExercises]);

    const ensureTemplatesLoaded = async (): Promise<TaskExerciseTemplate[] | null> => {
        if (templatesLoaded) return templates;
        if (loadingTemplates) return null;

        setLoadingTemplates(true);
        try {
            const result = await listExerciseTemplates();
            setTemplates(result);
            setTemplatesLoaded(true);
            return result;
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Não foi possível carregar a biblioteca de exercícios." });
            return null;
        } finally {
            setLoadingTemplates(false);
        }
    };

    const openManualForm = () => {
        setExerciseForm({
            mode: "manual",
            customName: "",
            sets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 60,
            tempo: "",
            loadSuggestion: "",
            exerciseType: "NORMAL",
            exerciseTypeConfig: null,
        });
        setShowForm(true);
    };

    const openTemplateForm = async () => {
        const availableTemplates = await ensureTemplatesLoaded();
        if (!availableTemplates) return;
        if (availableTemplates.length === 0) {
            showToast({ variant: "error", description: "Nenhum exercício disponível na biblioteca." });
            return;
        }
        const first = availableTemplates[0];
        setExerciseForm({
            mode: "template",
            templateId: first?.id,
            customName: first?.name ?? "",
            sets: 3,
            repsMin: 8,
            repsMax: 12,
            restSeconds: 60,
            tempo: "",
            loadSuggestion: "",
            // Carregar o tipo e configuração do primeiro template
            exerciseType: (first?.exerciseType as ExerciseType) ?? "NORMAL",
            exerciseTypeConfig: (first?.exerciseTypeConfig as Record<string, unknown>) ?? null,
        });
        setShowForm(true);
    };

    const openEditForm = async (ex: TaskExercise) => {
        if (ex.exerciseTemplateId) await ensureTemplatesLoaded();
        setExerciseForm({
            id: ex.id,
            mode: ex.exerciseTemplateId ? "template" : "manual",
            templateId: ex.exerciseTemplateId ?? undefined,
            customName: ex.customName || ex.template?.name || "Exercício",
            sets: ex.sets,
            repsMin: ex.repsMin,
            repsMax: ex.repsMax,
            restSeconds: ex.restSeconds ?? 60,
            tempo: ex.tempo ?? "",
            loadSuggestion: ex.loadSuggestion ?? "",
            exerciseType: (ex.exerciseType as ExerciseType) ?? "NORMAL",
            exerciseTypeConfig: (ex.exerciseTypeConfig as Record<string, unknown>) ?? null,
        });
        setShowForm(true);
    };

    const closeForm = useCallback(() => {
        setShowForm(false);
        setExerciseForm(null);
        window.requestAnimationFrame(() => formTriggerRef.current?.focus());
    }, []);

    useEffect(() => {
        if (!showForm) return;
        const focusFrame = window.requestAnimationFrame(() => exerciseNameRef.current?.focus());
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                event.stopImmediatePropagation();
                closeForm();
                return;
            }

            if (event.key !== "Tab" || !exerciseFormDialogRef.current) return;
            const focusable = exerciseFormDialogRef.current.querySelectorAll<HTMLElement>(
                'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
            );
            const first = focusable.item(0);
            const last = focusable.item(focusable.length - 1);
            if (focusable.length === 0) {
                event.preventDefault();
                exerciseFormDialogRef.current.focus();
            } else if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
            event.stopImmediatePropagation();
        };
        document.addEventListener("keydown", handleEscape, true);
        return () => {
            window.cancelAnimationFrame(focusFrame);
            document.removeEventListener("keydown", handleEscape, true);
        };
    }, [showForm, closeForm]);

    const handleSave = async () => {
        if (!exerciseForm || !taskId) return;
        if (!exerciseForm.customName.trim()) {
            showToast({ variant: "error", description: "Informe o nome do exercício." });
            return;
        }

        setSaving(true);
        try {
            const payload: Record<string, unknown> = {
                customName: exerciseForm.customName.trim(),
                sets: exerciseForm.sets > 0 ? exerciseForm.sets : 3,
                repsMin: exerciseForm.repsMin > 0 ? exerciseForm.repsMin : 8,
                repsMax: exerciseForm.repsMax >= exerciseForm.repsMin ? exerciseForm.repsMax : 12,
                restSeconds: exerciseForm.restSeconds ?? 60,
                tempo: exerciseForm.tempo?.trim() || undefined,
                loadSuggestion: exerciseForm.loadSuggestion?.trim() || undefined,
                exerciseType: exerciseForm.exerciseType,
                exerciseTypeConfig: exerciseForm.exerciseTypeConfig,
            };

            if (exerciseForm.mode === "template" && exerciseForm.templateId) {
                payload.exerciseTemplateId = exerciseForm.templateId;
            }

            if (exerciseForm.id) {
                const saved = await updateTaskExercise({ taskId, exerciseId: exerciseForm.id, body: payload });
                setExercises((prev) =>
                    prev.map((e) => (e.id === saved.id ? saved : e)).sort((a, b) => a.order - b.order)
                );
            } else {
                const saved = await createTaskExercise({ taskId, body: payload });
                setExercises((prev) => [...prev, saved].sort((a, b) => a.order - b.order));
            }

            showToast({
                variant: "success",
                description: exerciseForm.id ? "Exercício atualizado." : "Exercício adicionado.",
            });
            closeForm();
            void refresh();
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao salvar exercício." });
        } finally {
            setSaving(false);
        }
    };

    // Two-click delete: first click sets confirmDeleteId, second click deletes
    const handleDeleteClick = (ex: TaskExercise) => {
        if (confirmDeleteId === ex.id) {
            // Second click - actually delete
            void performDelete(ex);
        } else {
            // First click - show confirmation
            setConfirmDeleteId(ex.id);
            // Auto-reset after 3 seconds if user doesn't confirm
            setTimeout(() => {
                setConfirmDeleteId((prev) => (prev === ex.id ? null : prev));
            }, 3000);
        }
    };

    const performDelete = async (ex: TaskExercise) => {
        if (!taskId) return;

        setDeletingId(ex.id);
        setConfirmDeleteId(null);
        try {
            await deleteTaskExercise({ taskId, exerciseId: ex.id });
            setExercises((prev) => prev.filter((e) => e.id !== ex.id));
            showToast({ variant: "success", description: "Exercício removido." });
            void refresh();
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao excluir exercício." });
        } finally {
            setDeletingId(null);
        }
    };

    // Handle reorder via drag-and-drop
    const handleReorder = async (newOrder: TaskExercise[]) => {
        if (reorderingId !== null || !taskId) return;

        // Update local state immediately for smooth UX
        setExercises(newOrder);

        // Find items that changed position
        const updates: Promise<unknown>[] = [];
        newOrder.forEach((ex, newIndex) => {
            const oldIndex = exercises.findIndex((e) => e.id === ex.id);
            if (oldIndex !== newIndex) {
                updates.push(
                    updateTaskExercise({
                        taskId,
                        exerciseId: ex.id,
                        body: {
                            customName: ex.customName,
                            sets: ex.sets,
                            repsMin: ex.repsMin,
                            repsMax: ex.repsMax,
                            restSeconds: ex.restSeconds ?? 60,
                            order: newIndex,
                        },
                    })
                );
            }
        });

        if (updates.length > 0) {
            setReorderingId(-1); // Use -1 to indicate any reordering
            try {
                await Promise.all(updates);
                void refresh();
            } catch (err) {
                console.error(err);
                showToast({ variant: "error", description: "Erro ao reordenar." });
            } finally {
                setReorderingId(null);
            }
        }
    };

    return (
        <AnimatePresence>
            {open && (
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
                        aria-labelledby="exercise-drawer-title"
                        tabIndex={-1}
                        className="fixed right-0 top-0 z-[100] h-full w-full max-w-xl overflow-y-auto border-l border-border-subtle bg-surface shadow-2xl"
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
                        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border-subtle bg-surface px-4 py-3 lg:px-6 lg:py-4">
                            <div className={isMobile ? "pl-3" : ""}>
                                <h2 id="exercise-drawer-title" className="text-base font-semibold text-foreground lg:text-lg">{taskTitle}</h2>
                                <p className="text-xs text-muted-foreground lg:text-sm">
                                    {exercises.length} exercício{exercises.length !== 1 ? "s" : ""}
                                </p>
                            </div>
                            <button
                                ref={closeButtonRef}
                                type="button"
                                onClick={onClose}
                                aria-label={`Fechar exercícios de ${taskTitle}`}
                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Mobile swipe hint */}
                        {isMobile && (
                            <p className="border-b border-border-subtle/50 py-1.5 text-center text-[10px] text-muted-foreground/50">
                                → Arraste para fechar
                            </p>
                        )}

                        {/* Content */}
                        <div className="space-y-4 p-4 lg:space-y-6 lg:p-6">
                            {/* Actions */}
                            <div className="flex flex-wrap gap-2 lg:gap-3">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={(event) => {
                                        formTriggerRef.current = event.currentTarget;
                                        openManualForm();
                                    }}
                                    disabled={!isOnline}
                                    className="gap-2"
                                >
                                    <Plus className="h-4 w-4" />
                                    Manual
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={(event) => {
                                        formTriggerRef.current = event.currentTarget;
                                        void openTemplateForm();
                                    }}
                                    disabled={!isOnline || loadingTemplates}
                                    className="gap-2"
                                >
                                    <Plus className="h-4 w-4" />
                                    {loadingTemplates ? "Carregando..." : "Da Biblioteca"}
                                </Button>
                            </div>

                            {/* Loading */}
                            {loading && <LoadingState message="Carregando exercícios..." />}

                            {!loading && Boolean(error) && !hasData && (
                                <ErrorState
                                    title="Não foi possível carregar exercícios"
                                    description="Os exercícios desta tarefa não estão disponíveis no momento."
                                    onRetry={() => void refresh()}
                                />
                            )}

                            {/* Empty */}
                            {!loading && !(Boolean(error) && !hasData) && exercises.length === 0 && (
                                <EmptyState
                                    title="Nenhum exercício"
                                    description="Adicione exercícios usando os botões acima."
                                    className="py-12"
                                />
                            )}

                            {/* List with drag-and-drop reordering */}
                            {!loading && !(Boolean(error) && !hasData) && exercises.length > 0 && (
                                <Reorder.Group
                                    axis="y"
                                    values={exercises}
                                    onReorder={isOnline ? handleReorder : () => { }}
                                    className="space-y-3"
                                >
                                    {exercises.map((ex) => {
                                        const name = ex.customName || ex.template?.name || "Exercício";
                                        const muscle = ex.template?.primaryMuscle as TrainingType | undefined;
                                        const badgeClass = muscle ? TRAINING_TYPE_CHIP_CLASSES[muscle] : TRAINING_TYPE_CHIP_CLASSES[trainingType];

                                        return (
                                            <Reorder.Item
                                                key={ex.id}
                                                value={ex}
                                                className="list-none"
                                                drag={isOnline ? "y" : false}
                                            >
                                                {isMobile ? (
                                                    <SwipeableListItem
                                                        leftActions={
                                                            !isOnline ? [] :
                                                                ex.exerciseTemplateId
                                                                    ? [PRESET_ACTIONS.delete(() => handleDeleteClick(ex))]  // Biblioteca: só excluir
                                                                    : [
                                                                        PRESET_ACTIONS.edit(() => openEditForm(ex)),
                                                                        PRESET_ACTIONS.delete(() => handleDeleteClick(ex)),
                                                                    ]  // Manual: editar + excluir
                                                        }
                                                        className="rounded-2xl lg:hidden"
                                                        disabled={!isOnline}
                                                    >
                                                        <div className="flex items-start gap-2 rounded-2xl border border-border-subtle bg-surface-muted/50 p-3 lg:gap-3 lg:p-4">
                                                            {/* Drag handle */}
                                                            <div className={`flex items-center pt-1 ${isOnline ? 'cursor-grab active:cursor-grabbing' : 'cursor-not-allowed opacity-50'} touch-none`}>
                                                                <GripVertical className="h-5 w-5 text-muted-foreground" />
                                                            </div>

                                                            {/* Info */}
                                                            <div className="flex-1 space-y-2">
                                                                <div className="flex flex-wrap items-center gap-2">
                                                                    <span className="text-sm font-semibold text-foreground">{name}</span>
                                                                    {muscle && (
                                                                        <span className={`badge text-[10px] ${badgeClass}`}>
                                                                            {TRAINING_TYPE_EMOJI[muscle]} {TRAINING_TYPE_LABELS[muscle]}
                                                                        </span>
                                                                    )}
                                                                    {ex.exerciseTemplateId && (
                                                                        <span className="badge text-[10px] border-amber-500/30 bg-amber-500/10 text-amber-400">
                                                                            📚 Biblioteca
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                                                                    <span className="rounded-full bg-surface px-2 py-0.5">
                                                                        {ex.sets}x {ex.repsMin}-{ex.repsMax} reps
                                                                    </span>
                                                                    {ex.restSeconds && (
                                                                        <span className="rounded-full bg-surface px-2 py-0.5">
                                                                            {ex.restSeconds}s descanso
                                                                        </span>
                                                                    )}
                                                                    {ex.loadSuggestion && (
                                                                        <span className="rounded-full bg-surface px-2 py-0.5">
                                                                            Carga: {ex.loadSuggestion}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-[10px] text-muted-foreground/50">
                                                                    ↕ Arraste para reordenar {ex.exerciseTemplateId ? '• Edite na biblioteca' : '• ← Arraste para editar/excluir'}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </SwipeableListItem>
                                                ) : (
                                                    <div className="hidden items-start gap-3 rounded-2xl border border-border-subtle bg-surface-muted/50 p-4 transition hover:border-primary/30 lg:flex">
                                                        {/* Drag handle */}
                                                        <div className="flex items-center pt-1 cursor-grab active:cursor-grabbing">
                                                            <GripVertical className="h-5 w-5 text-muted-foreground" />
                                                        </div>

                                                        {/* Info */}
                                                        <div className="flex-1 space-y-2">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="text-sm font-semibold text-foreground">{name}</span>
                                                                {muscle && (
                                                                    <span className={`badge text-[10px] ${badgeClass}`}>
                                                                        {TRAINING_TYPE_EMOJI[muscle]} {TRAINING_TYPE_LABELS[muscle]}
                                                                    </span>
                                                                )}
                                                                {ex.exerciseTemplateId && (
                                                                    <span className="badge text-[10px] border-amber-500/30 bg-amber-500/10 text-amber-400">
                                                                        📚 Biblioteca
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                                                                <span className="rounded-full bg-surface px-2 py-0.5">
                                                                    {ex.sets}x {ex.repsMin}-{ex.repsMax} reps
                                                                </span>
                                                                {ex.restSeconds && (
                                                                    <span className="rounded-full bg-surface px-2 py-0.5">
                                                                        {ex.restSeconds}s descanso
                                                                    </span>
                                                                )}
                                                                {ex.loadSuggestion && (
                                                                    <span className="rounded-full bg-surface px-2 py-0.5">
                                                                        Carga: {ex.loadSuggestion}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[10px] text-muted-foreground/50">
                                                                ↕ Arraste para reordenar
                                                            </p>
                                                        </div>

                                                        {/* Actions */}
                                                        <div className="flex gap-1">
                                                            {/* Exercícios da biblioteca NÃO podem ser editados aqui */}
                                                            {ex.exerciseTemplateId ? (
                                                                <a
                                                                    href="/exercises"
                                                                    className="compact-touch-target rounded-lg text-amber-400 transition hover:bg-amber-500/10"
                                                                    aria-label="Abrir biblioteca de exercícios"
                                                                    title="Edite na Biblioteca de Exercícios"
                                                                >
                                                                    📚
                                                                </a>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditForm(ex)}
                                                                    disabled={!isOnline}
                                                                    className="compact-touch-target rounded-lg text-muted-foreground transition hover:bg-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50"
                                                                    aria-label={`Editar ${name}`}
                                                                >
                                                                    <Edit3 className="h-4 w-4" />
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteClick(ex)}
                                                                disabled={deletingId === ex.id || !isOnline}
                                                                className={`compact-touch-target rounded-lg transition disabled:opacity-50 ${confirmDeleteId === ex.id
                                                                    ? "bg-red-500 text-white animate-pulse"
                                                                    : "text-muted-foreground hover:bg-red-500/10 hover:text-red-500"
                                                                    }`}
                                                                aria-label={confirmDeleteId === ex.id ? `Confirmar remoção de ${name}` : `Remover ${name} do treino`}
                                                                title={confirmDeleteId === ex.id ? "Clique novamente para confirmar" : "Remover do treino"}
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </Reorder.Item>
                                        );
                                    })}
                                </Reorder.Group>
                            )}
                        </div>

                        {/* Form Modal */}
                        <AnimatePresence>
                            {showForm && exerciseForm && (
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-2 sm:p-4"
                                    onClick={closeForm}
                                >
                                    <motion.div
                                        initial={{ scale: 0.95, opacity: 0 }}
                                        animate={{ scale: 1, opacity: 1 }}
                                        exit={{ scale: 0.95, opacity: 0 }}
                                        onClick={(e) => e.stopPropagation()}
                                        ref={exerciseFormDialogRef}
                                        role="dialog"
                                        aria-modal="true"
                                        aria-labelledby="exercise-form-title"
                                        tabIndex={-1}
                                        className="max-h-[calc(100dvh-1rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-border-subtle bg-surface shadow-2xl sm:max-h-[calc(100dvh-2rem)]"
                                    >
                                        <div className="sticky top-0 z-10 border-b border-border-subtle bg-surface px-4 py-3 sm:px-6 sm:py-4">
                                            <h3 id="exercise-form-title" className="text-base font-semibold text-foreground">
                                                {exerciseForm.id ? "Editar Exercício" : "Novo Exercício"}
                                            </h3>
                                        </div>
                                        <div className="space-y-3 px-4 py-3 sm:space-y-4 sm:px-6 sm:py-4">
                                            {/* Seletor de Tipo - PRIMEIRO para filtrar biblioteca */}
                                            <ExerciseTypeSelector
                                                value={exerciseForm.exerciseType}
                                                onChange={(type) => {
                                                    setExerciseForm((prev) => {
                                                        if (!prev) return prev;

                                                        // Se for modo template, buscar primeiro template do novo tipo
                                                        if (prev.mode === "template") {
                                                            const firstOfType = templates.find(
                                                                (t) => (t.exerciseType || "NORMAL") === type
                                                            );

                                                            if (firstOfType) {
                                                                // Carregar dados do primeiro template do tipo
                                                                return {
                                                                    ...prev,
                                                                    exerciseType: type,
                                                                    templateId: firstOfType.id,
                                                                    customName: firstOfType.name,
                                                                    exerciseTypeConfig: (firstOfType.exerciseTypeConfig as Record<string, unknown>) ?? null,
                                                                };
                                                            }
                                                        }

                                                        // SEMPRE criar um novo config do tipo correto ao mudar de tipo
                                                        // Isso evita que a config antiga (ex: PyramidConfig) seja passada para o novo formulário (ex: SupersetConfigForm)
                                                        let config: Record<string, unknown> | null = null;
                                                        if (type === "DROP_SET") {
                                                            config = createDefaultDropSetConfig();
                                                        } else if (type === "PYRAMID") {
                                                            config = createDefaultPyramidConfig();
                                                        } else if (type === "SUPERSET") {
                                                            config = { pairedExerciseName: "", restBetweenSupersets: 60, sets: 3, repsMin: 10, repsMax: 12 };
                                                        }
                                                        return { ...prev, exerciseType: type, exerciseTypeConfig: config };
                                                    });
                                                }}
                                            />

                                            {/* Biblioteca - filtrada pelo tipo selecionado */}
                                            {exerciseForm.mode === "template" && templates.length > 0 && (() => {
                                                // Filtrar templates pelo tipo selecionado
                                                const filteredTemplates = templates.filter((t) => {
                                                    const tplType = t.exerciseType || "NORMAL";
                                                    return tplType === exerciseForm.exerciseType;
                                                });

                                                if (filteredTemplates.length === 0) {
                                                    return (
                                                        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-600">
                                                            Nenhum exercício da biblioteca com tipo &quot;{exerciseForm.exerciseType}&quot;.
                                                            Use &quot;Manual&quot; ou selecione outro tipo.
                                                        </div>
                                                    );
                                                }

                                                return (
                                                    <div className="space-y-1">
                                                        <label className="text-xs text-muted-foreground">
                                                            Da biblioteca ({filteredTemplates.length} exercícios)
                                                        </label>
                                                        <select
                                                            value={exerciseForm.templateId ?? ""}
                                                            onChange={(e) => {
                                                                const id = Number(e.target.value) || undefined;
                                                                const tpl = templates.find((t) => t.id === id);
                                                                setExerciseForm((prev) => {
                                                                    if (!prev) return prev;
                                                                    // Carregar todos os dados do template selecionado
                                                                    return {
                                                                        ...prev,
                                                                        templateId: id,
                                                                        customName: tpl?.name ?? prev.customName,
                                                                        // Carregar o tipo de exercício do template
                                                                        exerciseType: (tpl?.exerciseType as typeof prev.exerciseType) ?? "NORMAL",
                                                                        // Carregar a configuração salva do template
                                                                        exerciseTypeConfig: (tpl?.exerciseTypeConfig as Record<string, unknown>) ?? null,
                                                                    };
                                                                });
                                                            }}
                                                            className="w-full rounded-xl border border-border-subtle bg-surface-muted px-3 py-2 text-sm text-foreground"
                                                        >
                                                            {filteredTemplates.map((tpl) => (
                                                                <option key={tpl.id} value={tpl.id}>
                                                                    {tpl.name}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                );
                                            })()}
                                            <div className="space-y-1">
                                                <label htmlFor="exercise-name" className="text-xs text-muted-foreground">Nome</label>
                                                <Input
                                                    id="exercise-name"
                                                    ref={exerciseNameRef}
                                                    value={exerciseForm.customName}
                                                    onChange={(e) =>
                                                        setExerciseForm((prev) => (prev ? { ...prev, customName: e.target.value } : prev))
                                                    }
                                                    placeholder="Supino reto"
                                                />
                                            </div>

                                            {/* Formulários de configuração específicos */}
                                            {exerciseForm.exerciseType === "DROP_SET" && (
                                                <DropSetConfigForm
                                                    config={(exerciseForm.exerciseTypeConfig as DropSetConfig) ?? null}
                                                    onChange={(config) => setExerciseForm((prev) => prev ? { ...prev, exerciseTypeConfig: config } : prev)}
                                                    baseWeight={exerciseForm.loadSuggestion ? parseFloat(exerciseForm.loadSuggestion) || undefined : undefined}
                                                />
                                            )}

                                            {exerciseForm.exerciseType === "PYRAMID" && (
                                                <PyramidConfigForm
                                                    config={(exerciseForm.exerciseTypeConfig as PyramidConfig) ?? null}
                                                    onChange={(config) => setExerciseForm((prev) => prev ? { ...prev, exerciseTypeConfig: config } : prev)}
                                                />
                                            )}

                                            {exerciseForm.exerciseType === "SUPERSET" && (
                                                <SupersetConfigForm
                                                    config={exerciseForm.exerciseTypeConfig as { pairedExerciseId?: number | null; pairedExerciseName: string; sets: number; repsMin: number; repsMax: number; restBetweenSupersets: number } | null}
                                                    onChange={(config) => setExerciseForm((prev) => prev ? { ...prev, exerciseTypeConfig: config } : prev)}
                                                    templates={templates}
                                                    exerciseAName={exerciseForm.customName}
                                                />
                                            )}
                                            {/* Campos de Séries/Reps - APENAS para NORMAL */}
                                            {/* SUPERSET agora tem esses campos dentro do config form */}
                                            {exerciseForm.exerciseType === "NORMAL" && (
                                                <div className="grid grid-cols-3 gap-3">
                                                    <div className="space-y-1">
                                                        <label htmlFor="exercise-sets" className="text-xs text-muted-foreground">Séries</label>
                                                        <Input
                                                            id="exercise-sets"
                                                            type="number"
                                                            min={1}
                                                            value={exerciseForm.sets}
                                                            onChange={(e) =>
                                                                setExerciseForm((prev) => (prev ? { ...prev, sets: Number(e.target.value) || 1 } : prev))
                                                            }
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label htmlFor="exercise-reps-min" className="text-xs text-muted-foreground">Rep mín</label>
                                                        <Input
                                                            id="exercise-reps-min"
                                                            type="number"
                                                            min={1}
                                                            value={exerciseForm.repsMin}
                                                            onChange={(e) =>
                                                                setExerciseForm((prev) => (prev ? { ...prev, repsMin: Number(e.target.value) || 1 } : prev))
                                                            }
                                                        />
                                                    </div>
                                                    <div className="space-y-1">
                                                        <label htmlFor="exercise-reps-max" className="text-xs text-muted-foreground">Rep máx</label>
                                                        <Input
                                                            id="exercise-reps-max"
                                                            type="number"
                                                            min={1}
                                                            value={exerciseForm.repsMax}
                                                            onChange={(e) =>
                                                                setExerciseForm((prev) => (prev ? { ...prev, repsMax: Number(e.target.value) || 1 } : prev))
                                                            }
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {/* Campos de Descanso/Carga - APENAS para NORMAL */}
                                            {/* DROP_SET, PYRAMID e SUPERSET têm esses campos nos seus forms de config */}
                                            {exerciseForm.exerciseType === "NORMAL" && (
                                                <div className="grid grid-cols-2 gap-3">
                                                    <div className="space-y-1">
                                                        <label htmlFor="exercise-rest-seconds" className="text-xs text-muted-foreground">Descanso (s)</label>
                                                        <Input
                                                            id="exercise-rest-seconds"
                                                            type="number"
                                                            min={0}
                                                            value={exerciseForm.restSeconds}
                                                            onChange={(e) =>
                                                                setExerciseForm((prev) => (prev ? { ...prev, restSeconds: Number(e.target.value) || 0 } : prev))
                                                            }
                                                        />
                                                    </div>
                                                    {/* Carga: apenas NORMAL */}
                                                    {exerciseForm.exerciseType === "NORMAL" && (
                                                        <div className="space-y-1">
                                                            <label htmlFor="exercise-load-suggestion" className="text-xs text-muted-foreground">Carga sugerida</label>
                                                            <Input
                                                                id="exercise-load-suggestion"
                                                                value={exerciseForm.loadSuggestion ?? ""}
                                                                onChange={(e) =>
                                                                    setExerciseForm((prev) => (prev ? { ...prev, loadSuggestion: e.target.value } : prev))
                                                                }
                                                                placeholder="20kg"
                                                            />
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <div className="sticky bottom-0 flex flex-col-reverse gap-2 border-t border-border-subtle bg-surface px-4 py-3 sm:flex-row sm:justify-end sm:gap-3 sm:px-6 sm:py-4 [&>button]:min-h-11 [&>button]:w-full sm:[&>button]:w-auto">
                                            <Button variant="outline" onClick={closeForm}>
                                                Cancelar
                                            </Button>
                                            <Button onClick={handleSave} disabled={saving}>
                                                {saving ? "Salvando..." : exerciseForm.id ? "Salvar" : "Adicionar"}
                                            </Button>
                                        </div>
                                    </motion.div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}

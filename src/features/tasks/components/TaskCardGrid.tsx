// src/features/tasks/components/TaskCardGrid.tsx
"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { Dumbbell, Calendar, ChevronDown, Trash2, Edit3, MessageCircle, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useClientTasksContext } from "./ClientTasksTabsController";
import { useClientTasks } from "@/features/tasks/useClientTasks";
import { deleteClientTask } from "@/features/tasks/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { EmptyState, ErrorState, SkeletonCardGrid } from "@/components/states/AsyncStates";
import { useOnlineStatus } from "@/hooks/useOffline";
import ClientSelectionEmptyState from "@/features/clients/components/ClientSelectionEmptyState";
import StaleDataNotice from "@/components/StaleDataNotice";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
    TrainingType,
    TRAINING_TYPE_LABELS,
    TRAINING_TYPE_EMOJI,
    TRAINING_TYPES,
} from "@/lib/trainingTypes";
import { WEEK_DAYS, type DayKey, type ClientTask } from "@/features/tasks/types";

const ExercisesDrawer = dynamic(() => import("./ExercisesDrawer"), { ssr: false });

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

function getTrainingTypeChipMeta(trainingType?: TrainingType | null) {
    const fallback: TrainingType = "GERAL";
    const candidate = trainingType ?? fallback;
    const safe = (Object.prototype.hasOwnProperty.call(TRAINING_TYPE_LABELS, candidate)
        ? candidate
        : fallback) as TrainingType;

    return {
        type: safe,
        label: TRAINING_TYPE_LABELS[safe],
        emoji: TRAINING_TYPE_EMOJI[safe],
        className: TRAINING_TYPE_CHIP_CLASSES[safe],
    };
}

export default function TaskCardGrid() {
    const { selectedClient, refreshTrigger, setActiveTab, setEditingTask } = useClientTasksContext();
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();
    // Use the hook with offline support
    const {
        tasks: fetchedTasks,
        hasData,
        loading,
        error,
        isStale,
        refresh
    } = useClientTasks(selectedClient?.id ?? null);

    // Local state for tasks (to allow local deletions)
    const [tasks, setTasks] = useState<ClientTask[]>([]);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [pendingDelete, setPendingDelete] = useState<ClientTask | null>(null);

    // Filters
    const [trainingFilter, setTrainingFilter] = useState<TrainingType | "ALL">("ALL");
    const [dayFilter, setDayFilter] = useState<DayKey | "ALL">("ALL");
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    // Drawer state
    const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);

    // Sync tasks from hook to local state with proper typing
    useEffect(() => {
        if (fetchedTasks) {
            setTasks(fetchedTasks.map((t) => ({
                ...t,
                daysOfWeek: Array.isArray(t.daysOfWeek) ? (t.daysOfWeek as DayKey[]) : [],
            })));
        }
    }, [fetchedTasks]);

    useEffect(() => {
        setTrainingFilter("ALL");
        setDayFilter("ALL");
        setDrawerOpen(false);
        setSelectedTaskId(null);
    }, [selectedClient?.id]);

    // Refresh when trigger changes
    useEffect(() => {
        if (refreshTrigger > 0) {
            void refresh();
        }
    }, [refreshTrigger, refresh]);

    const filteredTasks = useMemo(() => {
        return tasks.filter((t) => {
            if (trainingFilter !== "ALL") {
                const tt = t.trainingType ?? "GERAL";
                if (tt !== trainingFilter) return false;
            }
            if (dayFilter !== "ALL") {
                const days = Array.isArray(t.daysOfWeek) ? t.daysOfWeek : [];
                if (!days.includes(dayFilter)) return false;
            }
            return true;
        });
    }, [tasks, trainingFilter, dayFilter]);
    const hasActiveFilters = trainingFilter !== "ALL" || dayFilter !== "ALL";
    const activeFilterSummary = [
        trainingFilter !== "ALL" ? TRAINING_TYPE_LABELS[trainingFilter] : null,
        dayFilter !== "ALL" ? WEEK_DAYS.find((day) => day.key === dayFilter)?.short : null,
    ].filter(Boolean).join(" · ");

    const handleDeleteClick = (task: ClientTask) => {
        setPendingDelete(task);
    };

    const performDelete = async (task: ClientTask) => {
        setDeletingId(task.id);
        try {
            await deleteClientTask(task.id);
            setTasks((prev) => prev.filter((t) => t.id !== task.id));
            setPendingDelete(null);
            showToast({ variant: "success", description: "Tarefa excluída com sucesso." });
        } catch (err) {
            console.error("Erro ao excluir tarefa:", err);
            showToast({ variant: "error", description: "Erro ao excluir tarefa." });
        } finally {
            setDeletingId(null);
        }
    };

    const handleOpenExercises = (taskId: number) => {
        setSelectedTaskId(taskId);
        setDrawerOpen(true);
    };

    const handleCloseDrawer = () => {
        setDrawerOpen(false);
        setSelectedTaskId(null);
    };

    const handleEdit = (task: ClientTask) => {
        setEditingTask(task);
        setActiveTab("new-task");
    };

    if (!selectedClient) {
        return (
            <ClientSelectionEmptyState />
        );
    }

    if (loading) {
        return (
            <div className="space-y-6">
                <div className="flex flex-wrap gap-2">
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="h-8 w-20 rounded-xl bg-surface-muted animate-pulse" />
                    ))}
                </div>
                <SkeletonCardGrid cards={4} />
            </div>
        );
    }

    if (error && !hasData) {
        return (
            <ErrorState
                title="Não foi possível carregar treinos"
                description="Os treinos deste aluno não estão disponíveis no momento."
                onRetry={() => void refresh()}
            />
        );
    }

    const selectedTask = tasks.find((t) => t.id === selectedTaskId);

    return (
        <>
            <div className="compact-stack">
                {/* Offline Indicator */}
                {isStale && <StaleDataNotice />}

                {/* Stats Bar */}
                <div className="flex flex-wrap items-center gap-2 lg:gap-4">
                    <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 lg:px-4 lg:py-2">
                        <span className="text-xl font-bold text-foreground lg:text-2xl">{tasks.length}</span>
                        <span className="text-sm text-muted-foreground">tarefas</span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 lg:px-4 lg:py-2">
                        <span className="text-xl font-bold text-green-500 lg:text-2xl">
                            {tasks.filter((t) => t.done).length}
                        </span>
                        <span className="text-sm text-muted-foreground">concluídas</span>
                    </div>
                </div>

                {/* Filters */}
                <div className="space-y-2 rounded-2xl border border-border-subtle bg-surface p-3 lg:space-y-3 lg:p-4">
                    <button
                        type="button"
                        aria-expanded={mobileFiltersOpen}
                        aria-controls="client-task-filters"
                        onClick={() => setMobileFiltersOpen((open) => !open)}
                        className="flex min-h-11 w-full items-center justify-between rounded-xl px-2 text-sm font-medium text-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:hidden"
                    >
                        <span className="inline-flex min-w-0 items-center gap-2">
                            <SlidersHorizontal aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" />
                            <span>Filtros</span>
                            <span className="truncate text-muted-foreground">
                                {hasActiveFilters ? activeFilterSummary : "Todos"}
                            </span>
                        </span>
                        <ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${mobileFiltersOpen ? "rotate-180" : ""}`} />
                    </button>
                    <div
                        id="client-task-filters"
                        className={`${mobileFiltersOpen ? "block" : "hidden"} space-y-2 lg:block lg:space-y-3`}
                    >
                    {/* Training Type Filter */}
                    <div className="space-y-1.5 lg:space-y-2">
                        <span id="training-filter-label" className="text-sm font-medium text-muted-foreground">Tipo de treino</span>
                        <div role="group" aria-labelledby="training-filter-label" className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setTrainingFilter("ALL")}
                                aria-pressed={trainingFilter === "ALL"}
                                className={`badge min-h-11 px-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${trainingFilter === "ALL"
                                    ? "border-primary bg-primary/10 text-primary"
                                    : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                                    }`}
                            >
                                Todos os tipos
                            </button>
                            {TRAINING_TYPES.map((tt) => {
                                const meta = getTrainingTypeChipMeta(tt);
                                const isActive = trainingFilter === tt;
                                return (
                                    <button
                                        key={tt}
                                        type="button"
                                        onClick={() => setTrainingFilter(tt)}
                                        aria-pressed={isActive}
                                        className={`badge min-h-11 gap-1 px-3 text-sm transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${isActive
                                            ? `${meta.className} ring-1 ring-primary/60`
                                            : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                                            }`}
                                    >
                                        <span>{meta.emoji}</span>
                                        <span>{meta.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Day Filter */}
                    <div className="space-y-1.5 lg:space-y-2">
                        <span id="day-filter-label" className="text-sm font-medium text-muted-foreground">Dia da semana</span>
                        <div role="group" aria-labelledby="day-filter-label" className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setDayFilter("ALL")}
                                aria-pressed={dayFilter === "ALL"}
                                className={`badge min-h-11 px-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${dayFilter === "ALL"
                                    ? "border-primary bg-primary/10 text-primary"
                                    : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                                    }`}
                            >
                                Todos os dias
                            </button>
                            {WEEK_DAYS.map((day) => (
                                <button
                                    key={day.key}
                                    type="button"
                                    onClick={() => setDayFilter(day.key)}
                                    aria-pressed={dayFilter === day.key}
                                    className={`badge min-h-11 px-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${dayFilter === day.key
                                        ? "border-primary bg-primary/10 text-primary"
                                        : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                                        }`}
                                >
                                    {day.short}
                                </button>
                            ))}
                        </div>
                    </div>
                    </div>
                </div>

                {hasActiveFilters && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
                            {filteredTasks.length} {filteredTasks.length === 1 ? "treino" : "treinos"} com esses filtros
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => { setTrainingFilter("ALL"); setDayFilter("ALL"); }}
                        >
                            Limpar filtros
                        </Button>
                    </div>
                )}

                {/* Tasks Grid */}
                {filteredTasks.length === 0 ? (
                    <EmptyState
                        title="Nenhuma tarefa encontrada"
                        description={
                            tasks.length === 0
                                ? "Crie a primeira tarefa para este cliente."
                                : "Ajuste os filtros para ver mais tarefas."
                        }
                        primaryAction={tasks.length === 0 ? (
                            <Button type="button" onClick={() => setActiveTab("new-task")}>
                                Criar primeiro treino
                            </Button>
                        ) : hasActiveFilters ? (
                            <Button type="button" variant="outline" onClick={() => { setTrainingFilter("ALL"); setDayFilter("ALL"); }}>
                                Limpar filtros
                            </Button>
                        ) : undefined}
                        className="py-12"
                    />
                ) : (
                    <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
                        {filteredTasks.map((task, index) => {
                            const meta = getTrainingTypeChipMeta(task.trainingType);
                            const days = Array.isArray(task.daysOfWeek) ? task.daysOfWeek : [];
                            const daysLabel = days.length > 0
                                ? days.map((d) => WEEK_DAYS.find((wd) => wd.key === d)?.short ?? d).join(" • ")
                                : "Sem dia definido";

                            return (
                                <motion.div
                                    key={task.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: index * 0.05, duration: 0.2 }}
                                    className="compact-card group flex flex-col gap-3 transition-all hover:border-primary/40 hover:shadow-lg lg:gap-4"
                                >
                                    {/* Header */}
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0 flex-1 space-y-1 lg:space-y-2">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h3 className="text-sm font-semibold text-foreground lg:text-base">{task.title}</h3>
                                                <span className={`badge whitespace-nowrap ${meta.className}`}>
                                                    {meta.emoji} {meta.label}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                <Calendar className="h-3.5 w-3.5" />
                                                <span>{daysLabel}</span>
                                            </div>
                                        </div>
                                        <span
                                            className={`badge ${task.done
                                                ? "badge-status-active"
                                                : "bg-amber-500/10 text-amber-600 border border-amber-500/40"
                                                }`}
                                        >
                                            {task.done ? "Concluída" : "Pendente"}
                                        </span>
                                    </div>

                                    {/* Description */}
                                    {task.description && (
                                        <p className="text-sm text-muted-foreground line-clamp-1 lg:line-clamp-2">
                                            {task.description}
                                        </p>
                                    )}

                                    {/* Actions */}
                                    <div className="flex flex-wrap items-center gap-1.5 border-t border-border-subtle pt-2 lg:gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleOpenExercises(task.id)}
                                            className="min-h-11 gap-2"
                                        >
                                            <Dumbbell className="h-4 w-4" />
                                            Ver Exercícios
                                        </Button>
                                        <Link
                                            href={`/feedback?clientId=${selectedClient.id}&taskId=${task.id}`}
                                            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-sm text-muted-foreground transition hover:border-sky-400/50 hover:text-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                        >
                                            <MessageCircle className="h-4 w-4" />
                                            Feedback
                                        </Link>
                                        <div className="flex-1" />
                                        <button
                                            type="button"
                                            onClick={() => handleEdit(task)}
                                            disabled={!isOnline}
                                            aria-label={`Editar treino ${task.title}`}
                                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                                            title="Editar tarefa"
                                        >
                                            <Edit3 className="h-4 w-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDeleteClick(task)}
                                            disabled={deletingId === task.id || !isOnline}
                                            aria-label={`Excluir treino ${task.title}`}
                                            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-red-500/10 hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                                            title="Excluir tarefa"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Exercises Drawer */}
            <ExercisesDrawer
                open={drawerOpen}
                onClose={handleCloseDrawer}
                taskId={selectedTaskId}
                taskTitle={selectedTask?.title ?? "Exercícios"}
                trainingType={(selectedTask?.trainingType as TrainingType) ?? "GERAL"}
            />
            <ConfirmDialog
                open={Boolean(pendingDelete)}
                title="Excluir tarefa?"
                description={<>A tarefa <strong>{pendingDelete?.title}</strong> será removida deste aluno.</>}
                confirmLabel="Excluir tarefa"
                busyLabel="Excluindo…"
                busy={deletingId !== null}
                onConfirm={() => pendingDelete ? performDelete(pendingDelete) : undefined}
                onCancel={() => setPendingDelete(null)}
            />
        </>
    );
}

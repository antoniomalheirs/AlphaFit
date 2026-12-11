// src/features/clients/components/ClientTasksManager.tsx
"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import {
  TrainingType,
  TRAINING_TYPE_LABELS,
  TRAINING_TYPE_EMOJI,
  TRAINING_TYPES,
} from "@/lib/trainingTypes";
import ClientTaskExercisesEditor from "@/features/tasks/components/ClientTaskExercisesEditor";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { LoadingState, EmptyState, SkeletonCardGrid } from "@/components/states/AsyncStates";
import { WEEK_DAYS, type DayKey, type ClientTask } from "@/features/tasks/types";
import { listClientTasks, createClientTask, updateClientTask, deleteClientTask } from "@/features/tasks/api";
import { listClients } from "@/features/clients/api";
import type { ClientBase as Client } from "@/features/clients/types";
import { useToast } from "@/components/ui/toast";
import { Textarea } from "@/components/ui/textarea"; // Importando o novo componente Textarea
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOffline";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useClientSearch } from "@/features/clients/useClientSearch";

const SyncSessionsModal = dynamic(() => import("@/features/tasks/components/SyncSessionsModal"), { ssr: false });

type ClientTaskFormPayload = Record<string, unknown>;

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
  const safe = (Object.prototype.hasOwnProperty.call(
    TRAINING_TYPE_LABELS,
    candidate
  )
    ? candidate
    : fallback) as TrainingType;

  return {
    type: safe,
    label: TRAINING_TYPE_LABELS[safe],
    emoji: TRAINING_TYPE_EMOJI[safe],
    className: TRAINING_TYPE_CHIP_CLASSES[safe],
  };
}

type TaskFormState = {
  title: string;
  description: string;
  daysOfWeek: DayKey[];
  trainingType: TrainingType;
};

export default function ClientTasksManager() {
  const { showToast } = useToast();
  const isOnline = useOnlineStatus();
  const [clients, setClients] = useState<Client[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);

  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);

  const [clientTasks, setClientTasks] = useState<ClientTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);

  const [taskForm, setTaskForm] = useState<TaskFormState>({
    title: "",
    description: "",
    daysOfWeek: [],
    trainingType: "GERAL",
  });
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null);
  const [savingTask, startSavingTask] = useTransition();
  const [pendingDelete, setPendingDelete] = useState<{ task: ClientTask; clientId: number } | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<number | null>(null);

  const [trainingFilter, setTrainingFilter] = useState<TrainingType | "ALL">(
    "ALL"
  );
  const [dayFilter, setDayFilter] = useState<DayKey | "ALL">("ALL");

  // Estado para modal de sincronização de sessões
  const [syncModal, setSyncModal] = useState<{
    open: boolean;
    taskId: number;
    taskTitle: string;
    originalDays: DayKey[];
    newDays: DayKey[];
  } | null>(null);

  const { query: clientsFilter, setQuery: setClientsFilter, filteredClients } = useClientSearch(clients);

  const filteredTasks = useMemo(
    () =>
      clientTasks.filter((t) => {
        if (trainingFilter !== "ALL") {
          const tt = t.trainingType ?? "GERAL";
          if (tt !== trainingFilter) return false;
        }
        if (dayFilter !== "ALL") {
          const days = Array.isArray(t.daysOfWeek) ? t.daysOfWeek : [];
          if (!days.includes(dayFilter)) return false;
        }
        return true;
      }),
    [clientTasks, trainingFilter, dayFilter]
  );

  const completedTasksCount = useMemo(
    () => clientTasks.filter((t) => t.done).length,
    [clientTasks]
  );
  const totalTasksCount = clientTasks.length;

  const hasClientsScroll = filteredClients.length > 5;

  const loadClients = useCallback(async () => {
    try {
      // CORREÇÃO DE PERFORMANCE: Adiciona noStats: true para pular o cálculo pesado
      // de estatísticas de tarefas no servidor, pois não são usadas nesta tela.
      const data = await listClients({ activeOnly: true, noStats: true });
      const arr = Array.isArray(data) ? data : [];

      // CORREÇÃO: Passamos o array direto para setClients.
      // O endpoint listClients já retorna objetos do tipo Client completo.
      setClients(arr);
    } catch (err) {
      console.error("Erro ao carregar clientes", err);
      setClients([]);
    } finally {
      setLoadingClients(false);
    }
  }, []);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  async function loadTasks(clientId: number) {
    setLoadingTasks(true);
    try {
      const arr = await listClientTasks(clientId);
      setClientTasks(
        arr.map((t) => ({
          ...t,
          daysOfWeek: Array.isArray(t.daysOfWeek)
            ? (t.daysOfWeek as DayKey[])
            : [],
        }))
      );
    } catch (err) {
      console.error("Erro ao carregar tarefas", err);
      setClientTasks([]);
    } finally {
      setLoadingTasks(false);
    }
  }

  function resetForm() {
    setEditingTaskId(null);
    setTaskForm({
      title: "",
      description: "",
      daysOfWeek: [],
      trainingType: "GERAL",
    });
  }

  function handleSelectClient(clientId: number) {
    setSelectedClientId(clientId);
    resetForm();
    void loadTasks(clientId);
  }

  function toggleDay(day: DayKey) {
    setTaskForm((prev) => {
      const exists = prev.daysOfWeek.includes(day);
      return {
        ...prev,
        daysOfWeek: exists
          ? prev.daysOfWeek.filter((d) => d !== day)
          : [...prev.daysOfWeek, day],
      };
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!selectedClientId) {
      showToast({ variant: "error", description: "Selecione um cliente." });
      return;
    }
    if (!taskForm.title.trim()) {
      showToast({ variant: "error", description: "Informe um título para a tarefa." });
      return;
    }

    startSavingTask(async () => {
      const isEditing = editingTaskId !== null;

      const basePayload: ClientTaskFormPayload = {
        title: taskForm.title.trim(),
        description: taskForm.description.trim() || null,
        trainingType: taskForm.trainingType,
        daysOfWeek: taskForm.daysOfWeek,
      };

      try {
        if (isEditing && editingTaskId !== null) {
          // Verificar se os dias de treino foram alterados
          const originalTask = clientTasks.find(t => t.id === editingTaskId);
          const originalDays = Array.isArray(originalTask?.daysOfWeek)
            ? (originalTask.daysOfWeek as DayKey[])
            : [];
          const newDays = taskForm.daysOfWeek;
          const daysChanged = JSON.stringify(originalDays.sort()) !== JSON.stringify([...newDays].sort());

          await updateClientTask(editingTaskId, {
            title: basePayload.title as string,
            description: (basePayload.description ?? null) as string | null,
            trainingType: (basePayload.trainingType ?? null) as TrainingType | null,
            daysOfWeek: (basePayload.daysOfWeek as DayKey[]) ?? [],
          });

          // Se dias foram alterados, mostrar modal de sincronização
          if (daysChanged && originalTask) {
            setSyncModal({
              open: true,
              taskId: editingTaskId,
              taskTitle: originalTask.title ?? '',
              originalDays,
              newDays,
            });
          } else {
            showToast({
              variant: "success",
              description: "Tarefa atualizada com sucesso.",
            });
          }
        } else {
          if (!selectedClientId) return;
          await createClientTask({
            clientId: selectedClientId,
            title: basePayload.title as string,
            description: (basePayload.description ?? null) as string | null,
            trainingType: (basePayload.trainingType ?? null) as TrainingType | null,
            daysOfWeek: (basePayload.daysOfWeek as DayKey[]) ?? [],
          });
          showToast({
            variant: "success",
            description: "Tarefa criada com sucesso.",
          });
        }

        resetForm();
        if (selectedClientId) {
          await loadTasks(selectedClientId);
        }
      } catch (err) {
        console.error("Erro ao salvar tarefa", err);
        showToast({ variant: "error", description: "Erro ao salvar tarefa." });
      }
    });
  }

  function handleDelete(task: ClientTask) {
    if (!selectedClientId) return;
    setPendingDelete({ task, clientId: selectedClientId });
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const { task, clientId } = pendingDelete;
    setDeletingTaskId(task.id);
    try {
      await deleteClientTask(task.id);
      await loadTasks(clientId);
      showToast({
        variant: "success",
        description: "Tarefa excluída com sucesso.",
      });
    } catch (err) {
      console.error("Erro ao excluir tarefa", err);
      showToast({ variant: "error", description: "Erro ao excluir tarefa." });
    } finally {
      setDeletingTaskId(null);
      setPendingDelete(null);
    }
  }

  function handleEdit(task: ClientTask) {
    setEditingTaskId(task.id);
    setTaskForm({
      title: task.title ?? "",
      description: task.description ?? "",
      daysOfWeek: Array.isArray(task.daysOfWeek)
        ? (task.daysOfWeek as DayKey[])
        : [],
      trainingType: (task.trainingType as TrainingType) ?? "GERAL",
    });
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Topo – header + KPIs */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5 shadow-md">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-primary/80">
              Planejamento semanal
            </p>
            <h2 className="text-sm sm:text-base font-semibold text-foreground">
              Tarefas e treinos dos clientes
            </h2>
            <p className="max-w-xl text-xs text-muted-foreground">
              Selecione um cliente, defina o tipo de treino, os dias da semana e
              gerencie as tarefas de forma focada, sem misturar com o cadastro
              geral.
            </p>
          </div>

          <div className="flex gap-3 text-xs">
            <div className="rounded-2xl border border-border-subtle bg-surface-muted px-3 py-2">
              <p className="text-[11px] text-muted-foreground">
                Tarefas criadas
              </p>
              <p className="mt-0.5 text-lg font-semibold text-foreground">
                {totalTasksCount}
              </p>
            </div>
            <div className="rounded-2xl border border-border-subtle bg-surface-muted px-3 py-2">
              <p className="text-[11px] text-muted-foreground">Concluídas</p>
              <p className="mt-0.5 text-lg font-semibold text-foreground">
                {completedTasksCount}{" "}
                <span className="text-[11px] text-muted-foreground">
                  (
                  {totalTasksCount > 0
                    ? Math.round(
                      (completedTasksCount / totalTasksCount) * 100
                    )
                    : 0}
                  %)
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Layout principal: coluna clientes + coluna direita */}
      <section className="grid gap-6 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        {/* Coluna esquerda – clientes + filtros */}
        <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-md">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                Clientes do prestador
              </h3>
              <p className="text-xs text-muted-foreground">
                Selecione um cliente para ver e editar as tarefas semanais.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-muted-foreground">
              Buscar cliente
            </label>
            <Input
              value={clientsFilter}
              onChange={(e) => setClientsFilter(e.target.value)}
              placeholder="Nome, e-mail ou telefone"
              className="h-8 text-xs"
            />
          </div>

          {/* Lista de clientes */}
          <div
            className={`mt-2 space-y-1 rounded-2xl border border-border-subtle bg-surface shadow-inner ${hasClientsScroll ? "max-h-64 overflow-y-auto" : ""
              }`}
          >
            {loadingClients && (
              <div className="px-3 py-2">
                <LoadingState message="Carregando clientes do prestador…" />
              </div>
            )}

            {!loadingClients && filteredClients.length === 0 && (
              <p className="px-3 py-2 text-xs text-muted-foreground">
                Nenhum cliente encontrado. Crie clientes na tela de{" "}
                <span className="font-medium">Clientes</span>.
              </p>
            )}

            {!loadingClients &&
              filteredClients.map((c) => {
                const isSelected = c.id === selectedClientId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectClient(c.id)}
                    className={`flex w-full items-center justify-between rounded-2xl px-3 py-2 text-left text-xs transition ${isSelected
                      ? "border border-primary/50 bg-primary/10 text-primary-foreground"
                      : "border border-transparent bg-surface hover:bg-surface-muted text-foreground"
                      }`}
                  >
                    <div className="flex flex-col">
                      <span className="font-medium">{c.name}</span>
                      <span className="text-[11px] text-muted-foreground">
                        {c.email || c.phone || "Sem contato definido"}
                      </span>
                    </div>
                    {!c.active && (
                      <span className="badge badge-status-inactive">
                        Inativo
                      </span>
                    )}
                  </button>
                );
              })}
          </div>

          {/* filtros rápidos */}
          <div className="space-y-3 border-t border-border-subtle pt-3">
            <p className="text-xs font-medium text-muted-foreground">
              Filtros rápidos das tarefas
            </p>

            {/* Filtro por tipo de treino */}
            <div className="space-y-2">
              <span className="block text-[11px] text-muted-foreground">
                Tipo de treino
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setTrainingFilter("ALL")}
                  className={`badge ${trainingFilter === "ALL"
                    ? "border-primary bg-primary/10 text-primary-foreground"
                    : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                    }`}
                >
                  Todos
                </button>

                {TRAINING_TYPES.map((tt) => {
                  const meta = getTrainingTypeChipMeta(tt);
                  const isActive = trainingFilter === tt;
                  return (
                    <button
                      key={tt}
                      type="button"
                      onClick={() => setTrainingFilter(tt)}
                      className={`badge gap-1 text-[11px] cursor-pointer ${isActive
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

            {/* Filtro por dia da semana */}
            <div className="space-y-2">
              <span className="block text-[11px] text-muted-foreground">
                Dia da semana
              </span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setDayFilter("ALL")}
                  className={`badge ${dayFilter === "ALL"
                    ? "border-primary bg-primary/10 text-primary-foreground"
                    : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                    }`}
                >
                  Todos
                </button>
                {WEEK_DAYS.map((day) => (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setDayFilter(day.key)}
                    className={`badge ${dayFilter === day.key
                      ? "border-primary bg-primary/10 text-primary-foreground"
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

        {/* Coluna direita – formulário + avaliações + lista de tarefas */}
        <div className="space-y-4">
          {/* formulário da tarefa */}
          <form
            onSubmit={handleSubmit}
            // ESTILO REFINADO: Fundo mais suave e sombra clean
            className="space-y-4 rounded-3xl border border-border-subtle bg-surface-muted/60 px-4 py-4 shadow-[0_12px_32px_rgba(15,23,42,0.35)] sm:px-10 sm:py-6"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  {editingTaskId
                    ? "Editar tarefa do cliente"
                    : "Nova tarefa para o cliente"}
                </h3>
                <p className="text-xs text-muted-foreground">
                  Defina o título, o tipo de treino e os dias da semana em que
                  o cliente deve cumprir esta tarefa.
                </p>
              </div>

              {editingTaskId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  className="h-7 text-xs"
                >
                  Cancelar edição
                </Button>
              )}
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-muted-foreground">
                  Título da tarefa
                </label>
                <Input
                  value={taskForm.title}
                  onChange={(e) =>
                    setTaskForm((prev) => ({
                      ...prev,
                      title: e.target.value,
                    }))
                  }
                  placeholder="Ex.: Treino Peito/Tríceps"
                  className="h-8 text-sm"
                />
              </div>

              <div className="space-y-1">
                <span className="block text-xs font-medium text-muted-foreground">
                  Tipo principal de treino
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TRAINING_TYPES.map((tt) => {
                    const meta = getTrainingTypeChipMeta(tt);
                    const isActive = taskForm.trainingType === tt;
                    return (
                      <button
                        key={tt}
                        type="button"
                        onClick={() =>
                          setTaskForm((prev) => ({
                            ...prev,
                            trainingType: tt,
                          }))
                        }
                        className={`badge gap-1 text-[11px] cursor-pointer ${isActive
                          ? `${meta.className} ring-1 ring-primary/60`
                          : "bg-surface-muted border border-border-subtle text-muted-foreground hover:border-border-subtle"
                          }`}
                      >
                        <span>{meta.emoji}</span>
                        <span>{meta.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-muted-foreground">
                Descrição (opcional)
              </label>
              <Textarea
                value={taskForm.description}
                onChange={(e) =>
                  setTaskForm((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
                rows={3}
                placeholder="Instruções extras, carga sugerida, observações, etc."
              />
            </div>

            <div className="space-y-1">
              <span className="block text-xs font-medium text-muted-foreground">
                Dias da semana
              </span>
              <div className="flex flex-wrap gap-1.5">
                {WEEK_DAYS.map((day) => {
                  const isActive = taskForm.daysOfWeek.includes(day.key);
                  return (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => toggleDay(day.key)}
                      className={`badge ${isActive
                        ? "border-primary bg-primary/10 text-primary-foreground"
                        : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                        }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="submit"
                disabled={savingTask || !selectedClientId || !isOnline}
                className="h-8 px-10 text-xs"
              >
                {!isOnline
                  ? "Offline"
                  : savingTask
                    ? "Salvando..."
                    : editingTaskId
                      ? "Salvar tarefa"
                      : "Criar tarefa"}
              </Button>
            </div>
          </form>

          {/* Lista de tarefas do cliente */}
          <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4 shadow-md">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">
                  Tarefas do cliente selecionado
                </h3>
                <p className="text-xs text-muted-foreground">
                  Use os filtros ao lado para focar por tipo ou dia da semana.
                  Clique em uma tarefa para editar e, dentro dela, ajuste os
                  exercícios e séries.
                </p>
              </div>
            </div>

            {!selectedClientId && (
              <p className="text-xs text-muted-foreground">
                Selecione um cliente na coluna à esquerda para visualizar e
                editar as tarefas.
              </p>
            )}

            {selectedClientId && loadingTasks && (
              <div className="mt-3">
                <SkeletonCardGrid cards={3} />
              </div>
            )}

            {selectedClientId &&
              !loadingTasks &&
              filteredTasks.length === 0 && (
                <EmptyState
                  title="Nenhuma tarefa para este cliente"
                  description="Crie o primeiro treino da semana para este aluno ou ajuste os filtros selecionados."
                  primaryAction={
                    <Button
                      type="button"
                      className="rounded-full px-3 py-1 text-[11px]"
                      onClick={() => {
                        if (typeof window !== "undefined") {
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }
                      }}
                    >
                      Criar primeira tarefa
                    </Button>
                  }
                  className="mt-3"
                />
              )}

            {selectedClientId &&
              !loadingTasks &&
              filteredTasks.length > 0 && (
                <div className="max-h-[420px] overflow-y-auto pr-1">
                  <ul className="space-y-3 text-sm">
                    {filteredTasks.map((t) => {
                      const meta = getTrainingTypeChipMeta(t.trainingType);
                      const hasDays =
                        Array.isArray(t.daysOfWeek) &&
                        t.daysOfWeek.length > 0;
                      const daysLabel = hasDays
                        ? t.daysOfWeek!
                          .map(
                            (d) =>
                              WEEK_DAYS.find((wd) => wd.key === d)?.short ??
                              d
                          )
                          .join(" • ")
                        : "Sem dia definido";

                      return (
                        // ESTILO REFINADO: Fundo sutil e hover elegante
                        <li
                          key={t.id}
                          className="flex flex-col gap-2 rounded-2xl border border-border-subtle bg-surface px-3 py-2 shadow-sm transition hover:border-primary/60 hover:shadow-md"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleEdit(t)}
                              className="flex flex-1 flex-col items-start text-left"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[13px] font-medium text-foreground">
                                  {t.title}
                                </span>
                                <span
                                  className={`badge whitespace-nowrap ${meta.className}`}
                                >
                                  {meta.emoji} {meta.label}
                                </span>
                                <span
                                  className={`badge ${t.done
                                    ? "badge-status-active"
                                    : "bg-amber-500/10 text-amber-600 border border-amber-500/40"
                                    }`}
                                >
                                  {t.done ? "Concluída" : "Pendente"}
                                </span>
                              </div>
                              <p className="pt-2 text-[11px] text-muted-foreground">
                                {daysLabel}
                              </p>
                              {t.description && (
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {t.description}
                                </p>
                              )}
                            </button>

                            <div className="flex flex-col items-end gap-1">
                              <div className="flex items-center gap-1">
                                <Link
                                  href={`/feedback?clientId=${selectedClientId}&taskId=${t.id}`}
                                  className="h-7 w-7 inline-flex items-center justify-center text-muted-foreground hover:text-sky-400 rounded-md hover:bg-sky-500/10 transition-colors"
                                  title="Abrir feedback"
                                >
                                  <MessageCircle className="h-4 w-4" />
                                </Link>
                                <Button
                                  type="button"
                                  variant="outline"
                                  className="h-7 w-7 text-[11px] p-0"
                                  onClick={() => handleDelete(t)}
                                  disabled={!isOnline}
                                  title="Excluir tarefa"
                                >
                                  ✕
                                </Button>
                              </div>
                            </div>
                          </div>

                          {/* Exercícios da tarefa */}
                          <ClientTaskExercisesEditor
                            taskId={t.id}
                            trainingType={t.trainingType ?? "GERAL"}
                          />
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
          </div>
        </div>
      </section>

      {/* Modal de sincronização de sessões */}
      {syncModal && (
        <SyncSessionsModal
          isOpen={syncModal.open}
          onClose={() => setSyncModal(null)}
          onSuccess={() => {
            setSyncModal(null);
            showToast({
              variant: "success",
              description: "Tarefa atualizada com sucesso.",
            });
          }}
          taskId={syncModal.taskId}
          taskTitle={syncModal.taskTitle}
          newDaysOfWeek={syncModal.newDays}
        />
      )}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Excluir tarefa?"
        description={<>A tarefa <strong>{pendingDelete?.task.title}</strong> será removida deste aluno.</>}
        confirmLabel="Excluir tarefa"
        busyLabel="Excluindo…"
        busy={deletingTaskId !== null}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

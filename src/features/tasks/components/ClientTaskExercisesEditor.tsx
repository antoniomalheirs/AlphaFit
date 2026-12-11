"use client";

import { useEffect, useState, FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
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
import {
  TrainingType,
  TRAINING_TYPE_LABELS,
  TRAINING_TYPE_EMOJI,
} from "@/lib/trainingTypes";
import {
  type ExerciseType,
  type DropSetConfig,
  type PyramidConfig,
  getExerciseTypeChipMeta,
  createDefaultDropSetConfig,
  createDefaultPyramidConfig,
} from "@/lib/exerciseTypes";
import {
  ExerciseTypeSelector,
  DropSetConfigForm,
  PyramidConfigForm,
  SupersetConfigForm
} from "./exercise-types";
import type { SupersetConfig } from "./exercise-types/SupersetConfigForm";
import { useToast } from "@/components/ui/toast";
import { useOnlineStatus } from "@/hooks/useOffline";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

type ClientTaskExercisesPayload = Record<string, unknown>;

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

// Usamos o tipo vindo da API como base para os templates
type ExerciseTemplate = TaskExerciseTemplate;

type ExerciseFormMode = "manual" | "template";

type ExerciseFormState = {
  id?: number;
  mode: ExerciseFormMode;
  templateId?: number;
  customName: string;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSeconds: number;
  tempo?: string;
  loadSuggestion?: string;
  // Novos campos para tipos de exercício
  exerciseType: ExerciseType;
  exerciseTypeConfig?: Record<string, unknown> | null;
};

type Props = {
  taskId: number;
  /** Tipo principal da tarefa (usado como fallback de cor/emoji) */
  trainingType?: TrainingType | null;
};

function getExerciseMuscleMeta(
  ex: TaskExercise,
  fallbackTraining?: TrainingType | null
) {
  const raw = ex.template?.primaryMuscle as TrainingType | undefined;

  let type: TrainingType | null = null;

  if (raw && Object.prototype.hasOwnProperty.call(TRAINING_TYPE_LABELS, raw)) {
    type = raw as TrainingType;
  } else if (
    fallbackTraining &&
    Object.prototype.hasOwnProperty.call(TRAINING_TYPE_LABELS, fallbackTraining)
  ) {
    type = fallbackTraining as TrainingType;
  }

  if (!type) return null;

  return {
    type,
    label: TRAINING_TYPE_LABELS[type],
    emoji: TRAINING_TYPE_EMOJI[type],
    className: TRAINING_TYPE_CHIP_CLASSES[type],
  };
}

export default function ClientTaskExercisesEditor({
  taskId,
  trainingType,
}: Props) {
  const { showToast } = useToast();
  const isOnline = useOnlineStatus();
  const [exercises, setExercises] = useState<TaskExercise[]>([]);
  const [templates, setTemplates] = useState<ExerciseTemplate[]>([]);
  const [templatesLoaded, setTemplatesLoaded] = useState(false);
  const [loadingTemplates, setLoadingTemplates] = useState(false);

  const { exercises: fetchedExercises, hasData, loading, error, refresh } =
    useTaskExercises(taskId);

  const errorMessage =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : null;

  useEffect(() => {
    if (!fetchedExercises) return;
    const ordered = fetchedExercises
      .slice()
      .sort((a, b) => a.order - b.order || a.id - b.id);
    setExercises(ordered);
  }, [fetchedExercises]);

  const [showExerciseForm, setShowExerciseForm] = useState(false);
  const [exerciseForm, setExerciseForm] = useState<ExerciseFormState | null>(
    null
  );
  const [savingExercise, setSavingExercise] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [pendingDelete, setPendingDelete] = useState<TaskExercise | null>(null);
  const [reorderingId, setReorderingId] = useState<number | null>(null);
  const [, setAdding] = useState<ExerciseFormMode | null>(null);

  // =========================
  // LOADERS
  // =========================

  async function ensureTemplatesLoaded(): Promise<ExerciseTemplate[] | null> {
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
      showToast({
        variant: "error",
        description: "Não foi possível carregar a biblioteca de exercícios.",
      });
      return null;
    } finally {
      setLoadingTemplates(false);
    }
  }

  // =========================
  // FORM HELPERS
  // =========================

  function updateExerciseForm<K extends keyof ExerciseFormState>(
    key: K,
    value: ExerciseFormState[K]
  ) {
    setExerciseForm((prev) =>
      prev
        ? {
          ...prev,
          [key]: value,
        }
        : prev
    );
  }

  function buildPayload(form: ExerciseFormState) {
    const { mode, templateId, customName, sets, repsMin, repsMax } = form;
    const restSeconds = form.restSeconds ?? 60;
    const tempo = form.tempo?.trim() || undefined;
    const loadSuggestion = form.loadSuggestion?.trim() || undefined;

    const payload: ClientTaskExercisesPayload = {
      customName: customName.trim(),
      sets: Number.isFinite(sets) && sets > 0 ? sets : 3,
      repsMin: Number.isFinite(repsMin) && repsMin > 0 ? repsMin : 8,
      repsMax: Number.isFinite(repsMax) && repsMax >= repsMin ? repsMax : 12,
      restSeconds: Number.isFinite(restSeconds) ? restSeconds : 60,
      tempo,
      loadSuggestion,
      exerciseType: form.exerciseType,
      exerciseTypeConfig: form.exerciseType !== "NORMAL" ? form.exerciseTypeConfig : null,
    };

    if (mode === "template" && templateId) {
      payload.exerciseTemplateId = templateId;
    }

    return payload;
  }

  // =========================
  // Abertura de formulários
  // =========================

  function openManualForm() {
    setExerciseForm({
      id: undefined,
      mode: "manual",
      templateId: undefined,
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
    setAdding("manual");
    setShowExerciseForm(true);
  }

  async function openTemplateForm() {
    const availableTemplates = await ensureTemplatesLoaded();
    if (!availableTemplates) return;
    if (availableTemplates.length === 0) {
      showToast({
        variant: "error",
        description: "Nenhum exercício disponível na biblioteca. Crie um primeiro em /exercises."
      });
      return;
    }
    const first = availableTemplates[0];
    setExerciseForm({
      id: undefined,
      mode: "template",
      templateId: first?.id,
      customName: first?.name ?? "",
      sets: 3,
      repsMin: 8,
      repsMax: 12,
      restSeconds: 60,
      tempo: "",
      loadSuggestion: "",
      exerciseType: (first?.exerciseType as ExerciseType) ?? "NORMAL",
      exerciseTypeConfig: first?.exerciseTypeConfig ?? null,
    });
    setAdding("template");
    setShowExerciseForm(true);
  }

  async function openEditForm(ex: TaskExercise) {
    if (ex.exerciseTemplateId) await ensureTemplatesLoaded();
    setExerciseForm({
      id: ex.id,
      mode: ex.exerciseTemplateId ? "template" : "manual",
      templateId: ex.exerciseTemplateId ?? undefined,
      customName:
        ex.customName ||
        ex.template?.name ||
        ex.customDescription ||
        "Exercício",
      sets: ex.sets,
      repsMin: ex.repsMin,
      repsMax: ex.repsMax,
      restSeconds: ex.restSeconds ?? 60,
      tempo: ex.tempo ?? "",
      loadSuggestion: ex.loadSuggestion ?? "",
      exerciseType: (ex.exerciseType as ExerciseType) ?? "NORMAL",
      exerciseTypeConfig: ex.exerciseTypeConfig as DropSetConfig | null ?? null,
    });
    setAdding(null);
    setShowExerciseForm(true);
  }

  function closeForm() {
    setShowExerciseForm(false);
    setExerciseForm(null);
    setAdding(null);
  }

  // =========================
  // CRUD EXERCÍCIO
  // =========================

  async function handleSaveExercise(e: FormEvent) {
    e.preventDefault();
    if (!exerciseForm) return;

    if (!exerciseForm.customName.trim()) {
      showToast({ variant: "error", description: "Informe o nome do exercício." });
      return;
    }

    setSavingExercise(true);
    try {
      const payload = buildPayload(exerciseForm);

      let saved: TaskExercise;

      if (exerciseForm.id) {
        // editar existente
        saved = await updateTaskExercise({
          taskId,
          exerciseId: exerciseForm.id,
          body: payload,
        });
      } else {
        // criar novo
        saved = await createTaskExercise({
          taskId,
          body: payload,
        });
      }

      setExercises((prev) => {
        const list = exerciseForm.id
          ? prev.map((e) => (e.id === saved.id ? saved : e))
          : [...prev, saved];
        return list.sort((a, b) => a.order - b.order || a.id - b.id);
      });
      showToast({
        variant: "success",
        description: exerciseForm.id
          ? "Exercício do treino atualizado com sucesso."
          : "Exercício adicionado ao treino.",
      });

      void refresh();
      closeForm();
    } catch (err) {
      console.error(err);
      showToast({ variant: "error", description: "Erro ao salvar exercício." });
    } finally {
      setSavingExercise(false);
    }
  }

  function handleDeleteExercise(ex: TaskExercise) {
    setPendingDelete(ex);
  }

  async function confirmDeleteExercise() {
    if (!pendingDelete) return;
    const ex = pendingDelete;
    setDeletingId(ex.id);
    try {
      await deleteTaskExercise({ taskId, exerciseId: ex.id });

      setExercises((prev) => prev.filter((e) => e.id !== ex.id));
      void refresh();
      showToast({
        variant: "success",
        description: "Exercício removido do treino.",
      });
    } catch (err) {
      console.error(err);
      showToast({ variant: "error", description: "Erro ao excluir exercício." });
    } finally {
      setDeletingId(null);
      setPendingDelete(null);
    }
  }

  async function handleMove(ex: TaskExercise, direction: "up" | "down") {
    if (reorderingId !== null) return;

    const ordered = exercises
      .slice()
      .sort((a, b) => a.order - b.order || a.id - b.id);
    const index = ordered.findIndex((e) => e.id === ex.id);
    if (index === -1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= ordered.length) return;

    const current = ordered[index];
    const target = ordered[targetIndex];

    setReorderingId(ex.id);

    try {
      const buildPayloadFor = (item: TaskExercise, newOrder: number) => ({
        customName: item.customName,
        exerciseTemplateId: item.exerciseTemplateId ?? undefined,
        sets: item.sets,
        repsMin: item.repsMin,
        repsMax: item.repsMax,
        restSeconds: item.restSeconds ?? 60,
        tempo: item.tempo ?? undefined,
        loadSuggestion: item.loadSuggestion ?? undefined,
        order: newOrder,
      });

      await Promise.all([
        updateTaskExercise({
          taskId,
          exerciseId: current.id,
          body: buildPayloadFor(current, target.order),
        }),
        updateTaskExercise({
          taskId,
          exerciseId: target.id,
          body: buildPayloadFor(target, current.order),
        }),
      ]);

      setExercises((prev) =>
        prev
          .map((e) => {
            if (e.id === current.id) return { ...e, order: target.order };
            if (e.id === target.id) return { ...e, order: current.order };
            return e;
          })
          .sort((a, b) => a.order - b.order || a.id - b.id)
      );

      void refresh();
      showToast({
        variant: "success",
        description: "Ordem dos exercícios atualizada.",
      });
    } catch {
      showToast({ variant: "error", description: "Erro ao reordenar exercícios." });
    } finally {
      setReorderingId(null);
    }
  }

  const hasExercises = exercises.length > 0;
  const totalSets = exercises.reduce((sum, ex) => sum + (ex.sets || 0), 0);
  const manualCount = exercises.filter((ex) => !ex.exerciseTemplateId).length;
  const templateCount = exercises.length - manualCount;

  // =========================
  // RENDER
  // =========================

  return (
    <>
    <div className="mt-3 rounded-xl border border-border-subtle bg-surface p-3 sm:p-4 shadow-sm">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Exercícios deste treino
            </h4>
            {trainingType && (
              <span
                className={`badge ${TRAINING_TYPE_CHIP_CLASSES[trainingType]
                  }`}
              >
                {TRAINING_TYPE_EMOJI[trainingType]}{" "}
                {TRAINING_TYPE_LABELS[trainingType]}
              </span>
            )}
          </div>

          {hasExercises && (
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted-foreground">
              <span className="badge border-border-subtle bg-surface-muted px-2">
                {exercises.length}{" "}
                {exercises.length === 1 ? "exercício" : "exercícios"}
              </span>
              <span className="badge border-border-subtle bg-surface-muted px-2">
                {totalSets} {totalSets === 1 ? "série" : "séries"} no total
              </span>
              {manualCount > 0 && (
                <span className="badge border-border-subtle bg-surface-muted px-2">
                  {manualCount}{" "}
                  {manualCount === 1 ? "manual" : "manuais"}
                </span>
              )}
              {templateCount > 0 && (
                <span className="badge border-border-subtle bg-surface-muted px-2">
                  {templateCount} da biblioteca
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={openManualForm}
            disabled={!isOnline}
            className="rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-surface-muted hover:border-border-strong disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Exercício manual
          </button>

          <button
            type="button"
            onClick={openTemplateForm}
            disabled={!isOnline || loadingTemplates}
            className="rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-[11px] font-medium text-foreground hover:bg-surface-muted hover:border-border-strong disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loadingTemplates ? "Carregando biblioteca..." : "+ Da biblioteca"}
          </button>
        </div>
      </div>

      {/* Estados de carregamento / vazio / erro */}
      {loading && (
        <div className="mt-2">
          <LoadingState
            message="Carregando exercícios deste treino…"
            className="text-[11px] text-muted-foreground"
          />
        </div>
      )}

      {!loading && Boolean(error) && !hasData && (
        <ErrorState
          title="Não foi possível carregar exercícios"
          description={errorMessage || "Os exercícios deste treino não estão disponíveis no momento."}
          onRetry={() => void refresh()}
          className="mt-2"
        />
      )}

      {!loading && !(Boolean(error) && !hasData) && !hasExercises && (
        <EmptyState
          title="Nenhum exercício cadastrado"
          description="Use os botões acima para adicionar exercícios manualmente ou a partir da biblioteca."
          className="mt-2 text-[11px]"
        />
      )}

      {/* Lista de exercícios */}
      {!loading && hasExercises && !(Boolean(error) && !hasData) && (
        <ul className="mt-3 flex flex-col gap-2">
          {exercises.map((ex) => {
            const muscleMeta = getExerciseMuscleMeta(ex, trainingType ?? null);
            const exerciseTypeMeta = getExerciseTypeChipMeta(ex.exerciseType);

            const name =
              (ex.exerciseTemplateId && ex.template?.name) ||
              ex.customName ||
              ex.template?.name ||
              "Exercício";

            return (
              <li
                key={ex.id}
                className="flex flex-col gap-2 rounded-2xl border border-border-subtle bg-surface-muted/70 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                {/* ESQUERDA: infos do exercício */}
                <div className="flex flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      {name}
                    </span>
                    {muscleMeta && (
                      <span
                        className={`badge ${muscleMeta.className}`}
                      >
                        {muscleMeta.emoji} {muscleMeta.label}
                      </span>
                    )}
                    {/* Badge de tipo de exercício (só mostra se não for NORMAL) */}
                    {ex.exerciseType && ex.exerciseType !== "NORMAL" && (
                      <span className={`badge ${exerciseTypeMeta.className}`}>
                        {exerciseTypeMeta.emoji} {exerciseTypeMeta.label}
                      </span>
                    )}
                    {ex.exerciseTemplateId && (
                      <span className="badge border-amber-500/30 bg-amber-500/10 px-2 text-amber-400" title="Edite este exercício na página Biblioteca de Exercícios">
                        📚 Biblioteca
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="rounded-full bg-surface px-2 py-0.5">
                      {ex.sets}x {ex.repsMin}-{ex.repsMax} reps
                    </span>
                    {ex.restSeconds && (
                      <span className="rounded-full bg-surface px-2 py-0.5">
                        Descanso: {ex.restSeconds}s
                      </span>
                    )}
                    {ex.tempo && (
                      <span className="rounded-full bg-surface px-2 py-0.5">
                        Tempo: {ex.tempo}
                      </span>
                    )}
                    {ex.loadSuggestion && (
                      <span className="rounded-full bg-surface px-2 py-0.5">
                        Carga: {ex.loadSuggestion}
                      </span>
                    )}
                  </div>

                  {/* Botões de ordem em linha com as infos */}
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span className="text-[10px] opacity-70">
                      Ordem atual: {ex.order}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleMove(ex, "up")}
                      disabled={reorderingId === ex.id || !isOnline}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border-subtle bg-surface text-[11px] hover:bg-surface-muted disabled:opacity-50"
                      title="Mover para cima"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(ex, "down")}
                      disabled={reorderingId === ex.id || !isOnline}
                      className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-border-subtle bg-surface text-[11px] hover:bg-surface-muted disabled:opacity-50"
                      title="Mover para baixo"
                    >
                      ↓
                    </button>
                  </div>
                </div>

                {/* DIREITA: ações */}
                <div className="flex items-center gap-2 self-end sm:self-auto">
                  {/* Exercícios da biblioteca NÃO podem ser editados aqui - apenas na página /exercises */}
                  {ex.exerciseTemplateId ? (
                    <a
                      href="/exercises"
                      className="rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-medium text-amber-400 hover:bg-amber-500/20"
                      title="Exercícios da biblioteca devem ser editados na página Biblioteca de Exercícios"
                    >
                      📚 Ver na biblioteca
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEditForm(ex)}
                      disabled={!isOnline}
                      className="rounded-full border border-border-subtle bg-surface px-3 py-1 text-[11px] font-medium text-foreground hover:bg-surface-muted disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Editar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDeleteExercise(ex)}
                    disabled={deletingId === ex.id || !isOnline}
                    className="rounded-full border border-red-500/50 bg-red-500/10 px-3 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/25 disabled:opacity-60"
                  >
                    {deletingId === ex.id ? "Excluindo..." : "Excluir"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* MODAL DE CRIAÇÃO/EDIÇÃO */}
      <AnimatePresence>
        {showExerciseForm && exerciseForm && (
          <motion.div
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={closeForm}
          >
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface shadow-lg">
              <div className="flex items-center justify-between border-b border-border-subtle px-10 py-3">
                <h5 className="text-sm font-semibold text-foreground">
                  {exerciseForm.id
                    ? "Editar exercício"
                    : exerciseForm.mode === "template"
                      ? "Adicionar exercício da biblioteca"
                      : "Novo exercício manual"}
                </h5>
                <button
                  type="button"
                  onClick={closeForm}
                  className="text-xs text-muted-foreground hover:text-foreground"
                >
                  Fechar
                </button>
              </div>

              <form
                onSubmit={handleSaveExercise}
                className="space-y-3 px-10 py-4 text-xs"
              >
                {exerciseForm.mode === "template" && templates.length > 0 && (() => {
                  // Filtra templates pelo tipo de exercício selecionado
                  const targetType = exerciseForm.exerciseType;
                  const filteredTemplates = templates.filter((t) => {
                    const tplType = t.exerciseType || "NORMAL";
                    return tplType === targetType;
                  });

                  return (
                    <div className="space-y-1">
                      <label className="block text-[11px] text-muted-foreground">
                        Exercício da biblioteca ({filteredTemplates.length} exercícios)
                      </label>
                      {filteredTemplates.length === 0 ? (
                        <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-400">
                          Nenhum exercício do tipo <strong>{exerciseForm.exerciseType}</strong> encontrado na biblioteca.
                          Crie um em <a href="/exercises" className="underline">Exercícios</a> ou selecione outro tipo.
                        </div>
                      ) : (
                        <select
                          value={exerciseForm.templateId ?? ""}
                          onChange={(e) => {
                            const tplId = Number(e.target.value) || undefined;
                            const tpl = filteredTemplates.find((t) => t.id === tplId);

                            setExerciseForm((prev) => {
                              if (!prev) return null;
                              return {
                                ...prev,
                                templateId: tplId,
                                customName: tpl?.name ?? prev.customName,
                                exerciseTypeConfig: tpl?.exerciseTypeConfig || null,
                              };
                            });
                          }}
                          className="w-full cursor-pointer rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-xs text-foreground"
                        >
                          {filteredTemplates.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })()}
                <div className="space-y-1">
                  <label className="block text-[11px] text-muted-foreground">
                    Nome do exercício
                  </label>
                  <input
                    type="text"
                    value={exerciseForm.customName}
                    onChange={(e) =>
                      updateExerciseForm("customName", e.target.value)
                    }
                    className="w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-xs text-foreground"
                    placeholder="Ex.: Supino reto com barra"
                  />
                </div>

                {/* Seletor de Tipo de Exercício */}
                <ExerciseTypeSelector
                  value={exerciseForm.exerciseType}
                  onChange={(type) => {
                    // Ao mudar o tipo, resetar para o primeiro template compatível (se em modo biblioteca)
                    if (exerciseForm.mode === "template") {
                      const compatibleTemplates = templates.filter((t) => (t.exerciseType || "NORMAL") === type);
                      const firstCompatible = compatibleTemplates[0];

                      // Determinar a config a usar: do template ou um default baseado no tipo
                      let newConfig: Record<string, unknown> | null = firstCompatible?.exerciseTypeConfig ?? null;
                      if (!newConfig) {
                        if (type === "DROP_SET") {
                          newConfig = createDefaultDropSetConfig();
                        } else if (type === "PYRAMID") {
                          newConfig = createDefaultPyramidConfig();
                        } else if (type === "SUPERSET") {
                          newConfig = { pairedExerciseName: "", restBetweenSupersets: 60 };
                        }
                      }

                      setExerciseForm((prev) => {
                        if (!prev) return null;
                        return {
                          ...prev,
                          exerciseType: type,
                          templateId: firstCompatible?.id,
                          customName: firstCompatible?.name ?? prev.customName,
                          exerciseTypeConfig: newConfig,
                        };
                      });
                    } else {
                      // Modo manual: atualiza o tipo e SEMPRE cria um novo config do tipo correto
                      // Isso evita que a config antiga (ex: PyramidConfig) seja passada para um novo formulário (ex: SupersetConfigForm)
                      let newConfig: Record<string, unknown> | null = null;
                      if (type === "DROP_SET") {
                        newConfig = createDefaultDropSetConfig();
                      } else if (type === "PYRAMID") {
                        newConfig = createDefaultPyramidConfig();
                      } else if (type === "SUPERSET") {
                        newConfig = { pairedExerciseName: "", restBetweenSupersets: 60, sets: 3, repsMin: 10, repsMax: 12 };
                      }

                      setExerciseForm((prev) => {
                        if (!prev) return null;
                        return {
                          ...prev,
                          exerciseType: type,
                          exerciseTypeConfig: newConfig,
                        };
                      });
                    }
                  }}
                />

                {/* Formulário de configuração específico para cada tipo */}
                {exerciseForm.exerciseType === "DROP_SET" && (
                  <DropSetConfigForm
                    config={(exerciseForm.exerciseTypeConfig as DropSetConfig | null) ?? null}
                    onChange={(config) => updateExerciseForm("exerciseTypeConfig", config)}
                    baseWeight={exerciseForm.loadSuggestion ? parseFloat(exerciseForm.loadSuggestion) || undefined : undefined}
                  />
                )}

                {exerciseForm.exerciseType === "PYRAMID" && (
                  <PyramidConfigForm
                    config={exerciseForm.exerciseTypeConfig as PyramidConfig | null ?? null}
                    onChange={(config) => updateExerciseForm("exerciseTypeConfig", config)}
                  />
                )}

                {exerciseForm.exerciseType === "SUPERSET" && (
                  <SupersetConfigForm
                    config={(exerciseForm.exerciseTypeConfig as SupersetConfig | null) ?? null}
                    onChange={(config) => updateExerciseForm("exerciseTypeConfig", config)}
                  />
                )}

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="block text-[11px] text-muted-foreground">
                      Séries
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={exerciseForm.sets}
                      onChange={(e) =>
                        updateExerciseForm("sets", Number(e.target.value) || 1)
                      }
                      className="w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-xs text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] text-muted-foreground">
                      Reps mín
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={exerciseForm.repsMin}
                      onChange={(e) =>
                        updateExerciseForm(
                          "repsMin",
                          Number(e.target.value) || 1
                        )
                      }
                      className="w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-xs text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] text-muted-foreground">
                      Reps máx
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={exerciseForm.repsMax}
                      onChange={(e) =>
                        updateExerciseForm(
                          "repsMax",
                          Number(e.target.value) || exerciseForm.repsMin
                        )
                      }
                      className="w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-xs text-foreground"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="block text-[11px] text-muted-foreground">
                      Descanso (segundos)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={exerciseForm.restSeconds}
                      onChange={(e) =>
                        updateExerciseForm(
                          "restSeconds",
                          Number(e.target.value) || 0
                        )
                      }
                      className="w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-xs text-foreground"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] text-muted-foreground">
                      Tempo / ritmo (opcional)
                    </label>
                    <input
                      type="text"
                      value={exerciseForm.tempo ?? ""}
                      onChange={(e) =>
                        updateExerciseForm("tempo", e.target.value)
                      }
                      className="w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-xs text-foreground"
                      placeholder="Ex.: 3-1-2"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] text-muted-foreground">
                    Carga sugerida (opcional)
                  </label>
                  <input
                    type="text"
                    value={exerciseForm.loadSuggestion ?? ""}
                    onChange={(e) =>
                      updateExerciseForm("loadSuggestion", e.target.value)
                    }
                    className="w-full rounded-md border border-border-subtle bg-surface-muted px-2 py-1 text-xs text-foreground"
                    placeholder="Ex.: 20 kg cada lado"
                  />
                </div>

                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeForm}
                    className="rounded-md border border-border-subtle bg-surface-muted px-3 py-1 text-[11px] text-muted-foreground hover:bg-surface"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={savingExercise}
                    className="rounded-md bg-primary px-3 py-1 text-[11px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                  >
                    {savingExercise
                      ? "Salvando..."
                      : exerciseForm.id
                        ? "Salvar alterações"
                        : "Salvar exercício"}
                  </button>
                </div>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    <ConfirmDialog
      open={Boolean(pendingDelete)}
      title="Remover exercício?"
      description={<>O exercício <strong>{pendingDelete?.customName}</strong> será removido deste treino.</>}
      confirmLabel="Remover exercício"
      busyLabel="Removendo…"
      busy={deletingId !== null}
      onConfirm={confirmDeleteExercise}
      onCancel={() => setPendingDelete(null)}
    />
    </>
  );
}

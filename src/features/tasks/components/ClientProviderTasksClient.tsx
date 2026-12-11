// src/features/tasks/components/ClientProviderTasksClient.tsx
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import Image from "next/image";
import {
  TrainingType,
  TRAINING_TYPE_LABELS,
  TRAINING_TYPE_EMOJI,
} from "@/lib/trainingTypes";
import {
  type DropSetConfig,
  getPrimaryMuscleChipMeta,
} from "@/lib/exerciseTypes";
import { getExerciseSetCount, normalizePyramidConfig } from "@/lib/exerciseSetCount";
import {
  DropSetExerciseCard,
  PyramidExerciseCard,
  SupersetExerciseCard,
} from "./exercise-types";
import { updateClientTaskDayDone } from "@/features/tasks/api";
import { listTaskExercises, updateTaskExerciseSetsProgress } from "@/features/tasks/exercisesApi";
import { EmptyState } from "@/components/states/AsyncStates";
import { useToast } from "@/components/ui/toast";
import { Check, ChevronRight, MessageSquare, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { useConfetti } from "@/hooks/useConfetti";
import { XPToast } from "@/components/GamificationComponents";

const ExerciseVideoModal = dynamic(() => import("./ExerciseVideoModal"), { ssr: false });
const LevelUpModal = dynamic(
  () => import("@/components/GamificationComponents").then((m) => m.LevelUpModal),
  { ssr: false }
);

const WEEK_DAYS = [
  { key: "MONDAY", label: "Segunda-feira", short: "Seg" },
  { key: "TUESDAY", label: "Terça-feira", short: "Ter" },
  { key: "WEDNESDAY", label: "Quarta-feira", short: "Qua" },
  { key: "THURSDAY", label: "Quinta-feira", short: "Qui" },
  { key: "FRIDAY", label: "Sexta-feira", short: "Sex" },
  { key: "SATURDAY", label: "Sábado", short: "Sáb" },
  { key: "SUNDAY", label: "Domingo", short: "Dom" },
] as const;

type DayKey = (typeof WEEK_DAYS)[number]["key"];
type Filter = "all" | "pending" | "done";

type FeedbackSummary = {
  threadId: number;
  lastMessageContent: string;
  lastMessageIsFromClient: boolean;
  lastMessageAt: string;
  trainerName?: string | null;
};

type ProviderTask = {
  id: number;
  title: string;
  description: string | null;
  done: boolean;
  daysOfWeek?: DayKey[] | null;
  dailyDone?: Record<string, boolean> | null;
  trainingType?: TrainingType | null;
  feedbackSummary?: FeedbackSummary | null;
};

type TaskExerciseTemplate = {
  id: number;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  primaryMuscle?: string | null;
};

type TaskExercise = {
  id: number;
  clientTaskId: number;
  exerciseTemplateId?: number | null;
  customName: string;
  customDescription?: string | null;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSeconds?: number | null;
  tempo?: string | null;
  loadSuggestion?: string | null;
  order: number;
  template?: TaskExerciseTemplate | null;
  setsProgress?: Record<string, boolean[]> | null;
  // Novos campos para tipos de exercício
  exerciseType?: "NORMAL" | "DROP_SET" | "SUPERSET" | "PYRAMID" | null;
  exerciseTypeConfig?: Record<string, unknown> | null;
  supersetGroupId?: string | null;
  supersetOrder?: number | null;
};

type Props = {
  initialTasks: ProviderTask[];
  clientId: number;
};

/* =========================================================================
   HELPERS
   ========================================================================= */

function getDailyDoneMap(task: { dailyDone?: unknown }): Record<string, boolean> {
  const raw = task.dailyDone as unknown;
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) {
    return raw as Record<string, boolean>;
  }
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, boolean>;
      }
    } catch {
      // ignora erros
    }
  }
  return {};
}

function isTaskDoneForDay(
  task: ProviderTask,
  day: DayKey | "NONE"
): boolean {
  if (day === "NONE") {
    return !!task.done;
  }
  const map = getDailyDoneMap(task);
  return !!map[day];
}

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


function viewKey(taskId: number, day: DayKey | "NONE") {
  return `${taskId} -${day} `;
}

function progressKey(taskId: number, day: DayKey | "NONE", exerciseId: number) {
  return `${taskId} -${day} -${exerciseId} `;
}

/**
 * Calcula o número de slots de progresso baseado no tipo de exercício
 */
function getExerciseProgressSlots(ex: TaskExercise): number {
  return getExerciseSetCount(ex.exerciseType, ex.exerciseTypeConfig, ex.sets) ?? 0;
}

/* =========================================================================
   COMPONENTE PRINCIPAL
   ========================================================================= */

export default function ClientProviderTasksClient({ initialTasks, clientId }: Props) {
  const { showToast } = useToast();
  const { fireStreakConfetti, fireWorkoutComplete, fireFirstWorkout } = useConfetti();
  const [, setNewBadge] = useState<{ type: string; name: string; description: string; icon: string } | null>(null);
  const normalizedInitialTasks = useMemo(
    () => (initialTasks ?? []).map((t) => ({
      ...t,
      daysOfWeek: Array.isArray(t.daysOfWeek)
        ? (t.daysOfWeek as DayKey[])
        : [],
    })),
    [initialTasks]
  );
  const initialTasksSignature = JSON.stringify(normalizedInitialTasks);
  const initialTasksSignatureRef = useRef(initialTasksSignature);
  const [tasks, setTasks] = useState<ProviderTask[]>(normalizedInitialTasks);

  useEffect(() => {
    if (initialTasksSignatureRef.current === initialTasksSignature) return;
    initialTasksSignatureRef.current = initialTasksSignature;
    setTasks(normalizedInitialTasks);
  }, [initialTasksSignature, normalizedInitialTasks]);

  const [filter, setFilter] = useState<Filter>("all");
  const [updating, setUpdating] = useState<{ id: number; day: DayKey } | null>(
    null
  );

  const [exercisesByTask, setExercisesByTask] = useState<
    Record<number, TaskExercise[]>
  >({});
  const [loadingExercises, setLoadingExercises] = useState<
    Record<number, boolean>
  >({});

  const [videoModal, setVideoModal] = useState<{
    title: string;
    mediaUrl: string;
    mediaType: "video" | "image";
  } | null>(null);

  const [expandedTasks, setExpandedTasks] = useState<Record<string, boolean>>(
    {}
  );
  const [setProgress, setSetProgress] = useState<Record<string, boolean[]>>({});
  const [allSeriesComplete, setAllSeriesComplete] = useState<Record<string, boolean>>({});

  // XP/Level Up state
  const [xpToastAmount, setXpToastAmount] = useState(0);
  const [showXpToast, setShowXpToast] = useState(false);
  const [levelUpData, setLevelUpData] = useState<{
    isOpen: boolean;
    level: number;
    title: string;
    color: string;
  }>({ isOpen: false, level: 1, title: "", color: "#6b7280" });

  const [todayKey, setTodayKey] = useState<DayKey | null>(null);
  const [, setMobileSelectedDay] = useState<DayKey | null>(
    null
  );

  useEffect(() => {
    const jsDay = new Date().getDay();
    let key: DayKey = "MONDAY";
    switch (jsDay) {
      case 0: key = "SUNDAY"; break;
      case 1: key = "MONDAY"; break;
      case 2: key = "TUESDAY"; break;
      case 3: key = "WEDNESDAY"; break;
      case 4: key = "THURSDAY"; break;
      case 5: key = "FRIDAY"; break;
      case 6: key = "SATURDAY"; break;
    }
    setTodayKey(key);
    setMobileSelectedDay(key);
  }, []);

  /* ===== ESTATÍSTICA GLOBAL ===== */
  const { totalCount, completedCount } = useMemo(() => {
    let total = 0;
    let completed = 0;
    for (const task of tasks) {
      const days = Array.isArray(task.daysOfWeek)
        ? (task.daysOfWeek as DayKey[])
        : [];
      if (!days.length) {
        total += 1;
        if (isTaskDoneForDay(task, "NONE")) completed += 1;
      } else {
        for (const day of days) {
          total += 1;
          if (isTaskDoneForDay(task, day)) completed += 1;
        }
      }
    }
    return { totalCount: total, completedCount: completed };
  }, [tasks]);

  const progressPercent =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  /* ===== AGRUPAMENTO POR DIA + FILTRO ===== */
  const grouped = useMemo(() => {
    const result: Record<DayKey | "NONE", ProviderTask[]> = {
      MONDAY: [], TUESDAY: [], WEDNESDAY: [], THURSDAY: [], FRIDAY: [], SATURDAY: [], SUNDAY: [], NONE: [],
    };
    for (const task of tasks) {
      const days = Array.isArray(task.daysOfWeek)
        ? (task.daysOfWeek as DayKey[])
        : [];
      if (!days.length) {
        const doneForNone = isTaskDoneForDay(task, "NONE");
        if (
          filter === "all" ||
          (filter === "pending" && !doneForNone) ||
          (filter === "done" && doneForNone)
        ) {
          result.NONE.push(task);
        }
        continue;
      }
      for (const day of days) {
        const doneForDay = isTaskDoneForDay(task, day);
        if (
          filter === "all" ||
          (filter === "pending" && !doneForDay) ||
          (filter === "done" && doneForDay)
        ) {
          result[day].push(task);
        }
      }
    }
    return result;
  }, [tasks, filter]);

  /* ===== RESUMO DO DIA ATUAL ===== */
  const todaySummary = useMemo(() => {
    if (!todayKey) return null;
    const tasksForToday = tasks.filter((t) =>
      Array.isArray(t.daysOfWeek) &&
      (t.daysOfWeek as DayKey[]).includes(todayKey)
    );
    return { total: tasksForToday.length };
  }, [tasks, todayKey]);

  function canMarkTaskDoneForDay(taskId: number, day: DayKey | "NONE"): boolean {
    if (day === "NONE") return true;
    const exercises = exercisesByTask[taskId];
    if (!exercises) return false;
    if (exercises.length === 0) return true;
    for (const ex of exercises) {
      const key = progressKey(taskId, day, ex.id);
      const arr = setProgress[key];
      const totalSets = getExerciseProgressSlots(ex);
      if (!arr || arr.length < totalSets) return false;
      for (let i = 0; i < totalSets; i++) {
        if (!arr[i]) return false;
      }
    }
    return true;
  }

  async function toggleTaskForDay(task: ProviderTask, day: DayKey, isUnscheduledTask = false) {
    if (!isUnscheduledTask && !canMarkTaskDoneForDay(task.id, day)) {
      showToast({
        variant: "error",
        description:
          "Conclua todas as séries de todos os exercícios deste dia antes de marcar o treino como concluído.",
      });
      return;
    }

    const currentMap = getDailyDoneMap(task);
    const nextDoneForDay = isUnscheduledTask ? !task.done : !currentMap[day];

    if (typeof window !== "undefined") {
      import("@/hooks/useHapticFeedback").then(({ haptic }) => {
        haptic(nextDoneForDay ? "success" : "light");
      });
    }

    setUpdating({ id: task.id, day });
    try {
      const updated = await updateClientTaskDayDone({
        id: task.id,
        day,
        doneForDay: nextDoneForDay,
      });

      setTasks((prev) =>
        prev.map((t) =>
          t.id === task.id
            ? {
              ...t,
              done: updated.done,
              dailyDone: getDailyDoneMap(updated),
            }
            : t
        )
      );

      // 🎮 Gamification: Trigger confetti and show badges
      if (nextDoneForDay && updated.gamification) {
        const gam = updated.gamification;

        // Fire appropriate confetti
        if (gam.totalWorkouts === 1) {
          // First workout ever! 🎉
          fireFirstWorkout();
        } else if (gam.streak?.milestoneReached) {
          // Streak milestone reached! 🔥
          fireStreakConfetti(gam.streak.milestoneReached);
        } else {
          // Regular workout complete
          fireWorkoutComplete();
        }

        // Show XP Toast
        if (gam.xp?.awarded) {
          setXpToastAmount(gam.xp.awarded);
          setShowXpToast(true);
        }

        // Show Level Up Modal
        if (gam.xp?.leveledUp && gam.xp?.level && gam.xp?.levelTitle) {
          setTimeout(() => {
            setLevelUpData({
              isOpen: true,
              level: gam.xp!.level,
              title: gam.xp!.levelTitle,
              color: gam.xp!.progress?.progressPercent ? "#8b5cf6" : "#6b7280",
            });
          }, 1500);
        }

        // Show new badge notifications
        if (gam.newBadges && gam.newBadges.length > 0) {
          gam.newBadges.forEach((badge: { type: string; name: string; description: string; icon: string }, index: number) => {
            setTimeout(() => {
              setNewBadge(badge);
              setTimeout(() => setNewBadge(null), 5000);
            }, index * 2000);
          });
        }
      }

      showToast({
        variant: "success",
        description: nextDoneForDay
          ? isUnscheduledTask
            ? "Treino marcado como concluído. 💪"
            : "Treino marcado como concluído para este dia. 💪"
          : isUnscheduledTask
            ? "Conclusão do treino removida."
            : "Marcação de conclusão deste dia foi removida.",
      });
    } catch (err) {
      console.error(err);
      showToast({ variant: "error", description: "Erro ao atualizar tarefa." });
    } finally {
      setUpdating((prev) =>
        prev && prev.id === task.id && prev.day === day ? null : prev
      );
    }
  }

  function initProgressForDay(
    taskId: number,
    day: DayKey | "NONE",
    list: TaskExercise[]
  ) {
    setSetProgress((prev) => {
      const next = { ...prev };
      for (const ex of list) {
        const key = progressKey(taskId, day, ex.id);
        if (next[key]) continue;
        const totalSets = getExerciseProgressSlots(ex);
        let base: boolean[] | null = null;

        // Tratar setsProgress: pode vir como objeto ou string JSON (caso de dupla serialização ou erro de tipo)
        let map: Record<string, unknown> | null = null;
        if (ex.setsProgress) {
          if (typeof ex.setsProgress === "string") {
            try {
              map = JSON.parse(ex.setsProgress);
            } catch {
              console.warn("Falha ao parsear setsProgress string:", ex.setsProgress);
            }
          } else if (typeof ex.setsProgress === "object") {
            map = ex.setsProgress as Record<string, unknown>;
          }
        }

        if (map) {
          const fromDay = map[day];

          if (typeof fromDay === "number" && Number.isFinite(fromDay)) {
            const done = Math.max(0, Math.min(totalSets, Math.floor(fromDay)));
            base = Array.from({ length: totalSets }, (_, i) => i < done);
          }

          if (!base && Array.isArray(fromDay)) {
            base = (fromDay as unknown[]).slice(0, totalSets).map(Boolean);
          }
        }
        let arr: boolean[];
        if (base) {
          if (base.length < totalSets) {
            arr = [...base, ...Array(totalSets - base.length).fill(false)];
          } else if (base.length > totalSets) {
            arr = base.slice(0, totalSets);
          } else {
            arr = base;
          }
        } else {
          arr = Array(totalSets).fill(false);
        }
        next[key] = arr;
      }
      return next;
    });
  }

  async function toggleExpandTask(taskId: number, day: DayKey | "NONE") {
    const vKey = viewKey(taskId, day);
    setExpandedTasks((prev) => ({
      ...prev,
      [vKey]: !prev[vKey],
    }));

    const existing = exercisesByTask[taskId];
    if (existing && existing.length > 0) {
      initProgressForDay(taskId, day, existing);
      return;
    }

    setLoadingExercises((prev) => ({ ...prev, [taskId]: true }));
    try {
      const list = await listTaskExercises(taskId);
      const ordered = [...list].sort((a, b) => a.order - b.order);
      setExercisesByTask((prev) => ({
        ...prev,
        [taskId]: ordered,
      }));
      initProgressForDay(taskId, day, ordered);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingExercises((prev) => ({ ...prev, [taskId]: false }));
    }
  }

  async function toggleSetDone(
    taskId: number,
    day: DayKey | "NONE",
    exerciseId: number,
    index: number
  ) {
    const key = progressKey(taskId, day, exerciseId);
    const currentArr = setProgress[key] ?? [];
    if (!currentArr.length || index < 0 || index >= currentArr.length) return;

    const clone = [...currentArr];
    const newValue = !clone[index];
    clone[index] = newValue;

    setSetProgress((prev) => ({
      ...prev,
      [key]: clone,
    }));

    try {
      const json = await updateTaskExerciseSetsProgress({
        exerciseId,
        body: {
          day,
          setIndex: index,
          done: newValue,
        },
      });

      if (json.setsProgress && json.setsProgress[day]) {
        const serverArr = json.setsProgress[day];
        setSetProgress((prev) => ({
          ...prev,
          [key]: [...serverArr],
        }));
      }

      if (day !== "NONE") {
        const exercises = exercisesByTask[taskId];
        if (exercises && exercises.length > 0) {
          let allDoneAfter = true;
          for (const ex of exercises) {
            const totalSets = getExerciseProgressSlots(ex);
            const k = progressKey(taskId, day, ex.id);
            let arr: boolean[];
            if (ex.id === exerciseId) {
              arr = clone;
            } else {
              arr = setProgress[k] ?? [];
            }
            if (!arr || arr.length < totalSets) {
              allDoneAfter = false;
              break;
            }
            for (let i = 0; i < totalSets; i++) {
              if (!arr[i]) {
                allDoneAfter = false;
                break;
              }
            }
            if (!allDoneAfter) break;
          }

          const taskDayKey = `${taskId}-${day}`;
          setAllSeriesComplete((prev) => ({
            ...prev,
            [taskDayKey]: allDoneAfter,
          }));

          const task = tasks.find((t) => t.id === taskId);
          if (task) {
            const map = getDailyDoneMap(task);
            const wasDoneForDay = !!map[day];
            if (wasDoneForDay && !allDoneAfter) {
              try {
                const updated = await updateClientTaskDayDone({
                  id: taskId,
                  day,
                  doneForDay: false,
                });
                setTasks((prev) =>
                  prev.map((t) =>
                    t.id === taskId
                      ? {
                        ...t,
                        done: updated.done,
                        dailyDone: updated.dailyDone && typeof updated.dailyDone === "object"
                          ? (updated.dailyDone as Record<string, boolean>)
                          : ({} as Record<string, boolean>),
                      }
                      : t
                  )
                );
              } catch (err) {
                console.error(err);
              }
            }
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
  }

  function renderExercise(
    taskId: number,
    day: DayKey | "NONE",
    ex: TaskExercise
  ) {
    const pKey = progressKey(taskId, day, ex.id);
    const setsArr = setProgress[pKey] ?? [];
    const name =
      ex.exerciseTemplateId && ex.template?.name
        ? ex.template.name
        : ex.customName || ex.template?.name || "Exercício";

    // === SPECIALIZED EXERCISE TYPES ===
    const exerciseType = ex.exerciseType ?? "NORMAL";

    // Drop-Set: renderiza card especializado
    if (exerciseType === "DROP_SET" && ex.exerciseTypeConfig) {
      let config = ex.exerciseTypeConfig;
      if (typeof config === "string") {
        try { config = JSON.parse(config); } catch { config = {}; }
      }
      const typedConfig = config as DropSetConfig;
      const dropsProgress = setsArr.slice(0, typedConfig.totalDrops);

      return (
        <li key={ex.id}>
          <DropSetExerciseCard
            exerciseName={name}
            config={typedConfig}
            loadSuggestion={ex.loadSuggestion ?? undefined}
            restSeconds={ex.restSeconds ?? undefined}
            dropsProgress={dropsProgress}
            onDropComplete={(dropIndex) => {
              toggleSetDone(taskId, day, ex.id, dropIndex);
            }}
            primaryMuscle={ex.template?.primaryMuscle}
          />
        </li>
      );
    }

    // Pyramid: renderiza card especializado
    if (exerciseType === "PYRAMID") {
      const typedConfig = normalizePyramidConfig(ex.exerciseTypeConfig);
      if (!typedConfig) {
        return <li key={ex.id} className="rounded-lg border border-border-subtle p-3 text-sm text-muted-foreground">Configuração de pirâmide inválida. Sincronize a tarefa novamente.</li>;
      }
      const pyramidProgress = setsArr.slice(0, typedConfig.sets.length);

      return (
        <li key={ex.id}>
          <PyramidExerciseCard
            exerciseName={name}
            config={typedConfig}
            restSeconds={ex.restSeconds ?? undefined}
            setsProgress={pyramidProgress}
            onSetComplete={(setIndex) => {
              toggleSetDone(taskId, day, ex.id, setIndex);
            }}
            primaryMuscle={ex.template?.primaryMuscle}
          />
        </li>
      );
    }

    // Superset: renderiza card especializado
    if (exerciseType === "SUPERSET") {
      // Garantir parsing do config (pode vir como string)
      let config = ex.exerciseTypeConfig;
      if (typeof config === "string") {
        try { config = JSON.parse(config); } catch { config = {}; }
      }

      const parsedConfig = config as {
        pairedExerciseName: string;
        restBetweenSupersets: number;
        sets?: number;
        repsMin?: number;
        repsMax?: number;
        pairedExerciseId?: number;
        pairedExercisePrimaryMuscle?: string;
      };

      // Priorizar sets do ex.sets (coluna do banco) sobre config para garantir consistência
      const progressSlots = getExerciseProgressSlots(ex);
      if (progressSlots < 2 || progressSlots % 2 !== 0) {
        return <li key={ex.id} className="rounded-lg border border-border-subtle p-3 text-sm text-muted-foreground">Configuração de superset inválida. Sincronize a tarefa novamente.</li>;
      }
      const supersetSets = progressSlots / 2;
      const supersetRepsMin = parsedConfig.repsMin ?? ex.repsMin ?? 10;
      const supersetRepsMax = parsedConfig.repsMax ?? ex.repsMax ?? 12;

      // Superset tem sets * 2 elementos (A + B para cada round)
      const targetLength = progressSlots;

      let supersetProgress: boolean[];

      // LOG DE DIAGNÓSTICO
      if (setsArr.length > 0) {
        // Debugging sets if needed
      }

      if (setsArr.length >= targetLength) {
        supersetProgress = setsArr.slice(0, targetLength);
      } else {
        // Preencher com false se falta elementos
        supersetProgress = [...setsArr, ...Array(targetLength - setsArr.length).fill(false)];
      }

      return (
        <li key={ex.id}>
          <SupersetExerciseCard
            exerciseAName={name}
            exerciseBName={parsedConfig.pairedExerciseName || "Exercício B"}
            config={{
              pairedExerciseName: parsedConfig.pairedExerciseName,
              restBetweenSupersets: parsedConfig.restBetweenSupersets ?? 0
            }}
            sets={supersetSets}
            repsMin={supersetRepsMin}
            repsMax={supersetRepsMax}
            setsProgress={supersetProgress}
            onSetComplete={(setIndex) => {
              toggleSetDone(taskId, day, ex.id, setIndex);
            }}
            muscleA={ex.template?.primaryMuscle}
            muscleB={parsedConfig.pairedExercisePrimaryMuscle as string | undefined}
          />
        </li>
      );
    }



    // === NORMAL EXERCISE TYPE (existing code) ===
    const hasImage =
      !!ex.template?.imageUrl && ex.template.imageUrl.trim().length > 0;
    const hasVideo =
      !!ex.template?.videoUrl && ex.template.videoUrl.trim().length > 0;

    const muscleMeta = getPrimaryMuscleChipMeta(
      ex.template?.primaryMuscle ?? null
    );

    return (
      <li
        key={ex.id}
        className="rounded-xl sm:rounded-2xl border border-border-subtle/70 bg-surface-muted/50 p-3 sm:p-4 shadow-sm"
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-1">
                <h4 className="text-sm font-semibold text-foreground truncate pl-0.5">{name}</h4>
                {muscleMeta && (
                  <span className={`badge shrink-0 text-[10px] sm:text-[11px] px-1.5 py-0.5 h-auto ${muscleMeta.className}`}>
                    {muscleMeta.label}
                  </span>
                )}
              </div>

              {ex.customDescription && (
                <div className="text-[11px] text-muted-foreground">
                  {ex.customDescription}
                </div>
              )}

              {!ex.customDescription && ex.template?.description && (
                <div className="text-[11px] text-muted-foreground line-clamp-2">
                  {ex.template.description}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 sm:items-start">
            {/* Stats - Left on Desktop / Top on Mobile */}
            <div className="flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                <span className="rounded-md bg-surface border border-border-subtle px-2 py-1 font-medium">
                  {ex.sets}x {ex.repsMin}-{ex.repsMax} reps
                </span>
                {ex.loadSuggestion && (
                  <span className="rounded-md bg-surface border border-border-subtle px-2 py-1">
                    Carga: {ex.loadSuggestion}
                  </span>
                )}
                {ex.restSeconds && (
                  <span className="rounded-md bg-surface border border-border-subtle px-2 py-1">
                    {ex.restSeconds}s descanso
                  </span>
                )}
              </div>

              {/* Series Buttons - Large Touch Targets */}
              {setsArr.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {setsArr.map((done, idx) => (
                    <motion.button
                      key={idx}
                      type="button"
                      aria-label={`Série ${idx + 1} ${name}`}
                      aria-pressed={done}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => {
                        const nextState = !done;
                        if (typeof window !== "undefined") {
                          import("@/hooks/useHapticFeedback").then(({ haptic }) => {
                            haptic(nextState ? "success" : "light");
                          });
                        }
                        toggleSetDone(taskId, day, ex.id, idx);
                      }}
                      className={cn(
                        "relative flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors",
                        done
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600"
                          : "border-border-subtle bg-surface text-muted-foreground hover:bg-surface-muted"
                      )}
                    >
                      <span className="relative flex h-3 w-3 items-center justify-center">
                        <AnimatePresence mode="wait">
                          {done && (
                            <motion.span
                              key="check"
                              initial={{ scale: 0, rotate: -45 }}
                              animate={{ scale: 1, rotate: 0 }}
                              exit={{ scale: 0, rotate: 45 }}
                              transition={{
                                type: "spring",
                                damping: 12,
                                stiffness: 400
                              }}
                            >
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                      Série {idx + 1}

                      {/* Celebration particles */}
                      {done && (
                        <motion.span
                          initial={{ scale: 0, opacity: 1 }}
                          animate={{ scale: 2, opacity: 0 }}
                          transition={{ duration: 0.5 }}
                          className="absolute inset-0 rounded-lg bg-emerald-500/20"
                        />
                      )}
                    </motion.button>
                  ))}
                </div>
              )}
            </div>

            {/* Media - Right on Desktop / Bottom on Mobile */}
            {(hasImage || hasVideo) && (
              <div className="mt-1 sm:mt-0 self-start sm:self-auto shrink-0">
                {hasImage ? (
                  <>
                  <button
                    type="button"
                    onClick={() => {
                      if (hasImage && ex.template?.imageUrl) {
                        setVideoModal({
                          title: name,
                          mediaUrl: ex.template.imageUrl,
                          mediaType: "image",
                        });
                      }
                    }}
                    className="group relative block overflow-hidden rounded-lg border border-border-subtle bg-surface shadow-sm transition hover:border-primary/50"
                  >
                    <div className="relative w-24 h-24 sm:w-32 sm:h-24 md:w-40 md:h-28">
                      <Image
                        src={ex.template!.imageUrl as string}
                        alt={name}
                        width={160}
                        height={112}
                        loading="lazy"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                    </div>
                  </button>
                  {hasVideo && ex.template?.videoUrl && (
                    <button
                      type="button"
                      onClick={() => setVideoModal({
                        title: name,
                        mediaUrl: ex.template!.videoUrl as string,
                        mediaType: "video",
                      })}
                      className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-medium text-foreground hover:border-primary hover:text-primary transition"
                    >
                      <Play className="h-3 w-3" /> Ver vídeo
                    </button>
                  )}
                  </>
                ) : hasVideo && ex.template?.videoUrl ? (
                  <button
                    type="button"
                    onClick={() =>
                      setVideoModal({
                        title: name,
                        mediaUrl: ex.template!.videoUrl as string,
                        mediaType: "video",
                      })
                    }
                    className="flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-[11px] font-medium text-foreground hover:border-primary hover:text-primary transition"
                  >
                    <Play className="h-3 w-3" /> Ver vídeo
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </li>
    );
  }

  function renderTaskItem(day: DayKey | "NONE", task: ProviderTask) {
    const isUpdating =
      updating &&
      updating.id === task.id &&
      (day === "NONE" || updating.day === day);

    const trainingMeta = getTrainingTypeChipMeta(task.trainingType);

    let checked = false;
    if (day === "NONE") {
      checked = !!task.done;
    } else {
      const map = getDailyDoneMap(task);
      checked = !!map[day];
    }

    const isDoneByDB = checked;
    const vKey = viewKey(task.id, day);
    const expanded = !!expandedTasks[vKey];
    const exercises = exercisesByTask[task.id] || [];
    const loading = !!loadingExercises[task.id];

    const taskDayKey = `${task.id}-${day}`;
    const canMarkForDay =
      day === "NONE" ? true : (canMarkTaskDoneForDay(task.id, day) || allSeriesComplete[taskDayKey]);

    const checkboxDisabled =
      isUpdating ||
      (day === "NONE" && !todayKey) ||
      (!isDoneByDB && !canMarkForDay);

    return (
      <li
        key={`${task.id}-${day}`}
        className="group flex flex-col gap-1 lg:gap-2 rounded-xl border border-border-subtle bg-surface/50 px-2.5 py-2 sm:bg-surface lg:px-4 lg:py-3.5 shadow-sm transition hover:border-primary/50"
      >
        <div className="flex flex-col sm:flex-row sm:items-start gap-3 sm:justify-between">
          {/* Checkbox & Header */}
          <div className="flex items-start gap-3 flex-1">
            <label className="flex items-start gap-3 cursor-pointer select-none flex-1">
              <div className={`
                         relative mt-0.5 flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md border transition-all
                         ${checked
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border-subtle bg-surface hover:border-primary/50"}
                         ${checkboxDisabled ? "opacity-50 cursor-not-allowed" : "focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2"}
                     `}>
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={checkboxDisabled}
                  onChange={() => {
                    if (day === "NONE") {
                      if (todayKey) void toggleTaskForDay(task, todayKey, true);
                      return;
                    }
                    void toggleTaskForDay(task, day);
                  }}
                  aria-label={`${checked ? "Desmarcar" : "Marcar como concluído"}: ${task.title}${day !== "NONE" ? `, ${WEEK_DAYS.find((item) => item.key === day)?.label ?? day}` : ", treino sem dia definido"}`}
                  className="sr-only"
                />
                {checked && <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={3} />}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <span className={`text-sm sm:text-base font-semibold text-foreground transition-all ${checked ? "line-through text-muted-foreground/60" : ""}`}>
                    {task.title}
                  </span>

                  {/* Mobile Badge */}
                  <span className={`sm:hidden badge whitespace-nowrap text-[10px] h-5 px-1.5 ${trainingMeta.className}`}>
                    {trainingMeta.emoji} {trainingMeta.label}
                  </span>
                </div>

                {task.description && (
                  <p className="mt-1 text-xs text-muted-foreground leading-relaxed line-clamp-2">
                    {task.description}
                  </p>
                )}

                {/* Feedback Chip */}
                {task.feedbackSummary && (
                  <Link
                    href={`/feedback?clientId=${clientId}&taskId=${task.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border-subtle bg-surface px-3 py-1 text-xs text-muted-foreground transition hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95"
                  >
                    <MessageSquare className="h-3 w-3" />
                    <span>Feedback</span>
                    {task.feedbackSummary.lastMessageIsFromClient ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    )}
                  </Link>
                )}

                {/* Warning if trying to check without finishing sets */}
                {day !== "NONE" && !checked && !isDoneByDB && !canMarkForDay && (
                  <p className="mt-1 sm:mt-2 flex items-center gap-1.5 text-[10px] font-medium text-amber-600">
                    <span className="h-1 w-1 rounded-full bg-amber-500"></span>
                    Conclua os exercícios primeiro
                  </p>
                )}
              </div>
            </label>
          </div>

          {/* Desktop Badge & Status */}
          <div className="hidden sm:flex flex-col items-end gap-1.5 shrink-0">
            <span className={`badge whitespace-nowrap ${trainingMeta.className}`}>
              {trainingMeta.emoji} {trainingMeta.label}
            </span>
            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${checked
              ? "bg-primary/10 text-primary border border-primary/20"
              : "bg-surface-muted text-muted-foreground border border-border-subtle"
              }`}>
              {checked ? "Concluído" : "Pendente"}
            </span>
          </div>
        </div>

        {/* Expand Button */}
        <button
          type="button"
          onClick={() => toggleExpandTask(task.id, day)}
          aria-expanded={expanded}
          aria-controls={`task-exercises-${task.id}-${day.toLowerCase()}`}
          aria-label={`${expanded ? "Ocultar" : "Ver"} exercícios de ${task.title}`}
          className="mt-0 flex min-h-11 w-full items-center justify-between rounded-lg bg-surface-muted/30 px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.99]"
        >
          <span className="flex items-center gap-1.5">
            <ChevronRight className={`h-4 w-4 transition-transform ${expanded ? "rotate-90" : ""}`} />
            {expanded ? "Ocultar exercícios" : "Ver exercícios"}
          </span>

          {day !== "NONE" && exercises.length > 0 && (
            <span className="text-[10px] opacity-70">
              {exercises.length} ex.
            </span>
          )}
        </button>

        <AnimatePresence>
          {expanded && (
            <motion.div
              id={`task-exercises-${task.id}-${day.toLowerCase()}`}
              role="region"
              aria-label={`Exercícios de ${task.title}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="border-t border-border-subtle/50 pt-3">
                {loading ? (
                  <div className="flex justify-center p-4">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  </div>
                ) : exercises.length === 0 ? (
                  <p className="text-center py-4 text-xs text-muted-foreground">
                    Nenhum exercício cadastrado.
                  </p>
                ) : (
                  <ul className="space-y-3 pb-1">
                    {exercises.map((ex) => renderExercise(task.id, day, ex))}
                  </ul>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </li>
    );
  }

  const hasAnyTask = totalCount > 0;

  return (
    <motion.section
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.22, 0.61, 0.36, 1] }}
      className="mt-0 sm:mt-6"
    >
      <div className="rounded-2xl border border-border-subtle bg-surface p-3 sm:p-5 lg:p-6 text-sm shadow-sm sm:shadow-md">
        {/* HEADER */}
        <div className="mb-3 flex flex-col gap-3 sm:mb-6 sm:gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-lg font-bold text-foreground">
              Seu progresso semanal
            </h2>
            <p className="max-w-xl text-xs sm:text-sm text-muted-foreground">
              Marque cada treino ao concluí-lo.
            </p>
          </div>

          {hasAnyTask && (
            <div className="flex flex-wrap items-center gap-3 sm:flex sm:gap-4">
              {/* Card: Progresso */}
              <div className="flex items-center justify-start gap-3 rounded-xl border border-border-subtle bg-surface-muted/30 px-3 py-2 sm:flex-row sm:justify-start sm:px-4 sm:py-2">
                <div className="relative h-10 w-10 sm:h-9 sm:w-9 flex items-center justify-center">
                  <svg
                    className="h-full w-full -rotate-90 text-primary"
                    viewBox="0 0 36 36"
                    role="progressbar"
                    aria-label="Progresso dos treinos na semana"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.max(0, Math.min(100, progressPercent))}
                    aria-valuetext={`${completedCount} de ${totalCount} treinos concluídos`}
                  >
                    <path className="text-border-subtle" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="4" />
                    <path className="text-primary transition-all duration-500 ease-out" strokeDasharray={`${progressPercent}, 100`} d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="4" />
                  </svg>
                  <span aria-hidden="true" className="absolute text-xs font-bold">{progressPercent}%</span>
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-xs font-medium uppercase text-muted-foreground">Semana</p>
                  <p className="text-sm font-semibold">{completedCount}/{totalCount}</p>
                </div>
              </div>

              {/* Mostra o descanso quando hoje não há tarefas; a lista já informa a contagem nos demais casos. */}
              {todaySummary?.total === 0 && <div className="flex flex-col items-center justify-center gap-1 rounded-xl border border-border-subtle bg-surface-muted/30 p-3 sm:flex-row sm:justify-start sm:px-4 sm:py-2">
                <div className="h-10 w-10 sm:h-9 sm:w-9 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                  <span className="text-lg">📅</span>
                </div>
                <div className="text-center sm:text-left">
                  <p className="text-xs font-medium uppercase text-muted-foreground">Hoje</p>
                  <p className="text-sm font-semibold text-foreground">Dia livre</p>
                </div>
              </div>}
            </div>
          )}
        </div>

        {!hasAnyTask ? (
          <EmptyState
            title="Tudo pronto"
            description="Você não tem treinos agendados no momento."
            className="py-12"
          />
        ) : (
          <>
            {/* FILTROS */}
            <div role="group" aria-label="Filtrar treinos por status" className="mb-2 sm:mb-6 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground mr-2 shrink-0">
                  Status:
                </span>
                {[
                  { id: 'all', label: 'Todos' },
                  { id: 'pending', label: 'Pendentes' },
                  { id: 'done', label: 'Concluídos' }
                ].map((opt) => (
                  <button
                    type="button"
                    key={opt.id}
                    onClick={() => setFilter(opt.id as Filter)}
                    aria-pressed={filter === opt.id}
                    className={`min-h-11 rounded-full px-4 py-2 text-sm font-medium transition whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:min-h-0 lg:px-3 lg:py-1.5 lg:text-xs ${filter === opt.id
                      ? "bg-foreground text-background"
                      : "bg-surface border border-border-subtle text-muted-foreground hover:bg-surface-muted"
                      }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {filter !== "all" && !WEEK_DAYS.some(({ key }) => grouped[key].length > 0) && grouped.NONE.length === 0 && (
              <div role="status" className="mb-4 rounded-xl border border-border-subtle bg-surface-muted/40 p-5 text-center">
                <p className="font-medium text-foreground">
                  Nenhum treino {filter === "pending" ? "pendente" : "concluído"} nesta semana.
                </p>
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-medium text-primary transition hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  Ver todos os treinos
                </button>
              </div>
            )}

            {/* LISTA DE TAREFAS */}
            <div className="space-y-1 lg:space-y-4">
              {grouped.NONE.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-2xl border border-border-subtle bg-surface shadow-sm"
                >
                  <div className="flex items-center justify-between border-b border-border-subtle/50 bg-surface-muted/30 px-3 py-2 sm:px-4 sm:py-3">
                    <div>
                      <h3 className="text-sm font-semibold text-foreground">Sem dia definido</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground">Treinos avulsos</p>
                    </div>
                    <span className="rounded-md border border-border-subtle/50 bg-surface px-2 py-1 text-xs font-medium text-muted-foreground">
                      {grouped.NONE.filter((task) => task.done).length}/{grouped.NONE.length}
                    </span>
                  </div>
                  <div className="space-y-3 bg-surface p-2 lg:p-4">
                    {grouped.NONE.map((task) => renderTaskItem("NONE", task))}
                  </div>
                </motion.div>
              )}
              {WEEK_DAYS.map(({ key, label, short }) => {
                const dayKey = key as DayKey;
                const tasksForDay = grouped[dayKey];

                if (!tasksForDay || tasksForDay.length === 0) return null;

                const doneForDay = tasksForDay.filter((t) =>
                  isTaskDoneForDay(t, key as DayKey)
                ).length;

                const isToday = todayKey === key;

                return (
                  <motion.div
                    key={key}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className={`rounded-2xl border bg-surface overflow-hidden transition-all
                        ${isToday ? "border-primary/50 shadow-md ring-1 ring-primary/20" : "border-border-subtle shadow-sm"}
                    `}
                  >
                    {/* Day Header */}
                    <div className={`px-4 py-3 flex items-center justify-between border-b border-border-subtle/50
                         ${isToday ? "bg-primary/5" : "bg-surface-muted/30"}
                    `}>
                      <div className="flex items-center gap-3">
                        <div className={`h-8 w-8 rounded-lg flex items-center justify-center font-bold text-xs
                                ${isToday ? "bg-primary text-primary-foreground" : "bg-surface-muted text-muted-foreground border border-border-subtle"}
                            `}>
                          {short}
                        </div>
                        <div>
                          <h3 className={`text-sm font-semibold ${isToday ? "text-primary" : "text-foreground"}`}>
                            {label} {isToday && <span className="ml-1 text-[10px] font-normal uppercase opacity-80">(Hoje)</span>}
                          </h3>
                        </div>
                      </div>
                      <div className="text-xs font-medium text-muted-foreground bg-surface px-2 py-1 rounded-md border border-border-subtle/50">
                        {doneForDay}/{tasksForDay.length}
                      </div>
                    </div>

                    <div className="p-3 sm:p-4 space-y-2 sm:space-y-3 bg-surface">
                      {tasksForDay.map((task) => renderTaskItem(dayKey, task))}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </>
        )}

        {/* MODAL DE VÍDEO COMPLETA (lazy-loaded) */}
        <ExerciseVideoModal
          videoModal={videoModal}
          onClose={() => setVideoModal(null)}
        />
      </div>

      {/* XP Toast */}
      <XPToast
        xpAmount={xpToastAmount}
        isVisible={showXpToast}
        onHide={() => setShowXpToast(false)}
      />

      {/* Level Up Modal */}
      <LevelUpModal
        isOpen={levelUpData.isOpen}
        onClose={() => setLevelUpData(prev => ({ ...prev, isOpen: false }))}
        newLevel={levelUpData.level}
        levelTitle={levelUpData.title}
        levelColor={levelUpData.color}
      />
    </motion.section>
  );
}

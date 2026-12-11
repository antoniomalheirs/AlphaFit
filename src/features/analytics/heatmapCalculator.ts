import { prisma } from "@/lib/prisma";
import {
  type DayKey,
  parseDailyDone,
  parseDaysOfWeek,
  parseSetsProgress,
} from "@/lib/schemas";
import {
  MUSCLE_GROUPS,
  type MuscleGroup,
  normalizeMuscleGroup,
  MUSCLE_LABELS,
} from "@/lib/muscleTypes";
import {
  TRAINING_TYPE_LABELS,
  normalizeTrainingType,
  type TrainingType,
} from "@/lib/trainingTypes";
import type { Role } from "@/features/auth/roles";

export type MuscleVolume = { planned: number; completed: number; percent: number };
export type HeatmapSnapshot = {
  volumes: Record<MuscleGroup, MuscleVolume>;
  maxCompleted: number;
  totals: {
    tasks: number;
    exercises: number;
    planned: number;
    completed: number;
  };
  dailyTotals: {
    day: DayKey;
    planned: number;
    completed: number;
    percent: number;
  };
  scope: "CLIENT" | "PROVIDER" | "ADMIN";
  subjectName?: string | null;
  empty: boolean;
};

export const MAX_HEATMAP_TASKS = 1_000;
export const MAX_HEATMAP_EXERCISES_PER_TASK = 100;

export class HeatmapCapacityError extends Error {
  constructor(resource: "tasks" | "exercises") {
    super(resource === "tasks"
      ? "Este período contém muitos treinos para calcular de uma só vez."
      : "Um treino contém muitos exercícios para calcular o heatmap.");
    this.name = "HeatmapCapacityError";
  }
}

function assertHeatmapCapacity(tasks: Array<{ exercises: unknown[] }>) {
  if (tasks.length > MAX_HEATMAP_TASKS) throw new HeatmapCapacityError("tasks");
  if (tasks.some((task) => task.exercises.length > MAX_HEATMAP_EXERCISES_PER_TASK)) {
    throw new HeatmapCapacityError("exercises");
  }
}

const TRAINING_TYPE_TO_MUSCLE: Partial<Record<TrainingType, MuscleGroup>> = {
  COSTAS: "COSTAS",
  PEITO: "PEITO",
  PERNAS: "PERNAS",
  OMBRO: "OMBRO",
  BRACOS: "BRACOS",
  CORE: "CORE",
  CARDIO: "CARDIO",
  CORPO_TODO: "PERNAS",
  GERAL: "OUTRO",
};

function parseSecondaryMuscles(raw: string | null): MuscleGroup[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((item) => normalizeMuscleGroup(item.trim()))
    .filter((m) => m !== "OUTRO");
}

function normalizeBool(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value > 0;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if (typeof record.done === "boolean") return record.done;
    if (typeof record.completed === "boolean") return record.completed;
    if (typeof record.checked === "boolean") return record.checked;
    if (typeof record.value === "boolean") return record.value;
  }
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

function collectBooleanArrays(value: unknown): boolean[][] {
  if (!value) return [];
  if (Array.isArray(value)) {
    const normalized = value
      .map((item) => normalizeBool(item))
      .filter((item): item is boolean => item === true || item === false);

    if (normalized.length) return [normalized];

    return value.flatMap((child) => collectBooleanArrays(child));
  }

  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).flatMap((child) => collectBooleanArrays(child));
  }

  return [];
}

function resolveSetsProgress(
  input: unknown,
  fallbackDay: DayKey
): Partial<Record<DayKey, boolean[]>> {
  const parsed = parseSetsProgress(input);
  if (Object.keys(parsed).length) return parsed;

  // Fall back to a permissive coercion when the stored JSON deviates from the expected schema.
  const source = (() => {
    if (typeof input === "string") {
      try {
        return JSON.parse(input);
      } catch {
        return null;
      }
    }
    return input;
  })();

  if (!source || typeof source !== "object") return {};

  // Handle legacy formats where the JSON is a bare array of booleans or truthy values.
  if (Array.isArray(source)) {
    const normalized = source
      .map((value) => normalizeBool(value))
      .filter((item): item is boolean => item === true || item === false);

    return normalized.length ? { [fallbackDay]: normalized } : {};
  }

  const dayKeys: DayKey[] = [
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
    "SUNDAY",
  ];

  const result: Partial<Record<DayKey, boolean[]>> = {};

  for (const key of dayKeys) {
    const raw = (source as Record<string, unknown>)[key];
    if (!Array.isArray(raw)) continue;

    const normalized = raw
      .map((value) => normalizeBool(value))
      .filter((item): item is boolean => item === true || item === false);

    if (normalized.length) {
      result[key] = normalized;
    }
  }

  // If no day keys were found but we have any array-like structure (including nested),
  // harvest the first boolean array we can find and assign it to the fallback day.
  if (!Object.keys(result).length) {
    const fallbackArrays = collectBooleanArrays(source);
    if (fallbackArrays.length) {
      result[fallbackDay] = fallbackArrays[0];
    }
  }

  return result;
}

function accumulateVolume(
  map: Record<MuscleGroup, { planned: number; completed: number }>,
  muscle: MuscleGroup,
  planned: number,
  completed: number,
  weight = 1
) {
  map[muscle].planned += planned * weight;
  map[muscle].completed += completed * weight;
}

function getSetsCount(
  exercise: { sets?: number | null },
  setsProgress: Partial<Record<DayKey, boolean[]>>
) {
  const baseSets = typeof exercise.sets === "number" && exercise.sets > 0 ? exercise.sets : 0;
  const progressMax = Math.max(
    ...Object.values(setsProgress).map((arr) => (Array.isArray(arr) ? arr.length : 0)),
    0
  );

  if (baseSets > 0) return baseSets;
  if (progressMax > 0) return progressMax;
  return 0;
}

function computeExerciseSets(
  sets: number,
  setsProgress: Partial<Record<DayKey, boolean[]>>,
  taskDays: DayKey[],
  dailyDone: Partial<Record<DayKey, boolean>>
) {
  const progressDays = Object.keys(setsProgress) as DayKey[];
  const doneDays = Object.entries(dailyDone)
    .filter(([, done]) => done)
    .map(([day]) => day as DayKey);

  const dayList = taskDays.length
    ? taskDays
    : progressDays.length
      ? progressDays
      : doneDays;

  const effectiveDays = dayList.length || (sets > 0 ? 1 : 0);
  const plannedSets = sets * effectiveDays;

  let completedSets = 0;
  for (const day of dayList) {
    const arr = setsProgress[day];
    if (Array.isArray(arr)) {
      completedSets += arr.filter(Boolean).length;
    } else if (dailyDone[day]) {
      completedSets += sets;
    }
  }

  const safePlanned = Math.max(plannedSets, completedSets);

  return { planned: safePlanned, completed: completedSets };
}

function computeExerciseSetsForDay(
  sets: number,
  setsProgress: Partial<Record<DayKey, boolean[]>>,
  taskDays: DayKey[],
  dailyDone: Partial<Record<DayKey, boolean>>,
  targetDay: DayKey
) {
  const progressDays = Object.keys(setsProgress) as DayKey[];
  const doneDays = Object.entries(dailyDone)
    .filter(([, done]) => done)
    .map(([day]) => day as DayKey);

  const dayList = taskDays.length
    ? taskDays
    : progressDays.length
      ? progressDays
      : doneDays;

  const planned = dayList.includes(targetDay) || dayList.length === 0 ? sets : 0;

  let completed = 0;
  const arr = setsProgress[targetDay];
  if (Array.isArray(arr)) {
    completed += arr.filter(Boolean).length;
  } else if (dailyDone[targetDay]) {
    completed += sets;
  }

  const safePlanned = Math.max(planned, completed);

  return { planned: safePlanned, completed };
}

function getTodayDayKey(): DayKey {
  const today = new Date();
  const index = today.getDay();
  const map: Record<number, DayKey> = {
    0: "SUNDAY",
    1: "MONDAY",
    2: "TUESDAY",
    3: "WEDNESDAY",
    4: "THURSDAY",
    5: "FRIDAY",
    6: "SATURDAY",
  };
  return map[index] ?? "MONDAY";
}

type ClientHeatmapTask = {
  trainingType: TrainingType;
  daysOfWeek: unknown;
  dailyDone: unknown;
  exercises: Array<{
    sets?: number | null;
    setsProgress?: unknown | null;
    template: { primaryMuscle: MuscleGroup; secondaryMuscles: string | null } | null;
  }>;
};

function buildClientHeatmapSnapshot(clientName: string | null, tasks: ClientHeatmapTask[]): HeatmapSnapshot {
  const volumes = MUSCLE_GROUPS.reduce(
    (acc, muscle) => ({ ...acc, [muscle]: { planned: 0, completed: 0 } }),
    {} as Record<MuscleGroup, { planned: number; completed: number }>
  );
  const totals = { tasks: tasks.length, exercises: 0, planned: 0, completed: 0 };
  const today = getTodayDayKey();
  const dailyTotals = { day: today, planned: 0, completed: 0 };

  for (const task of tasks) {
    const taskDays = parseDaysOfWeek(task.daysOfWeek);
    const dailyDone = parseDailyDone(task.dailyDone);
    const fallbackMuscle = TRAINING_TYPE_TO_MUSCLE[normalizeTrainingType(task.trainingType)] ?? "OUTRO";

    for (const exercise of task.exercises) {
      totals.exercises += 1;
      const muscle = exercise.template?.primaryMuscle
        ? normalizeMuscleGroup(exercise.template.primaryMuscle)
        : fallbackMuscle;
      const secondary = parseSecondaryMuscles(exercise.template?.secondaryMuscles ?? null);
      const setsProgress = resolveSetsProgress(exercise.setsProgress, today);
      const setsCount = getSetsCount(exercise, setsProgress);
      const { planned, completed } = computeExerciseSets(setsCount, setsProgress, taskDays, dailyDone);
      const { planned: todayPlanned, completed: todayCompleted } = computeExerciseSetsForDay(
        setsCount, setsProgress, taskDays, dailyDone, today
      );

      accumulateVolume(volumes, muscle, planned, completed, 1);
      for (const sec of secondary) accumulateVolume(volumes, sec, planned, completed, 0.5);
      totals.planned += planned;
      totals.completed += completed;
      dailyTotals.planned += todayPlanned;
      dailyTotals.completed += todayCompleted;
    }
  }

  const maxCompleted = Math.max(...Object.values(volumes).map(value => value.completed), 0);
  const finalVolumes = Object.fromEntries(Object.entries(volumes).map(([muscle, value]) => {
    const percent = value.planned > 0 ? Math.min(100, Math.round(value.completed / value.planned * 100)) : 0;
    return [muscle, { ...value, percent }];
  })) as Record<MuscleGroup, MuscleVolume>;
  const dailyPercent = dailyTotals.planned > 0
    ? Math.min(100, Math.round(dailyTotals.completed / dailyTotals.planned * 100))
    : 0;

  return {
    volumes: finalVolumes,
    maxCompleted,
    totals,
    dailyTotals: { ...dailyTotals, percent: dailyPercent },
    scope: "CLIENT",
    subjectName: clientName,
    empty: totals.planned === 0 && totals.completed === 0,
  };
}

export async function getHeatmapSnapshotForUser(options: {
  userId: string;
  role: Role;
  rangeDays?: number;
}): Promise<HeatmapSnapshot> {
  const { userId, role, rangeDays = 30 } = options;
  const minRange = Number.isFinite(rangeDays) && rangeDays > 0
    ? Math.min(rangeDays, MAX_HEATMAP_RANGE_DAYS)
    : 30;
  const since = new Date(Date.now() - minRange * 24 * 60 * 60 * 1000);

  const volumes = MUSCLE_GROUPS.reduce(
    (acc, muscle) => ({ ...acc, [muscle]: { planned: 0, completed: 0 } }),
    {} as Record<MuscleGroup, { planned: number; completed: number }>
  );
  const totals = { tasks: 0, exercises: 0, planned: 0, completed: 0 };

  let tasks: Array<{
    trainingType: TrainingType;
    daysOfWeek: unknown;
    dailyDone: unknown;
    client?: { name: string | null } | null;
    exercises: Array<{
      sets?: number | null;
      setsProgress?: unknown | null;
      template: {
        primaryMuscle: MuscleGroup;
        secondaryMuscles: string | null;
      } | null;
    }>;
  }> = [];
  let subjectName: string | null | undefined = null;
  let scope: HeatmapSnapshot["scope"] = "PROVIDER";
  const today = getTodayDayKey();

  const dailyTotals = { day: today, planned: 0, completed: 0 };

  if (role === "CLIENT") {
    const client = await prisma.client.findFirst({
      where: { authUserId: userId },
      select: { id: true, name: true },
    });
    if (!client) {
      const emptyDailyPercent = dailyTotals.planned > 0
        ? Math.min(100, Math.round((dailyTotals.completed / dailyTotals.planned) * 100))
        : 0;

      return {
        volumes: MUSCLE_GROUPS.reduce(
          (acc, muscle) => ({ ...acc, [muscle]: { planned: 0, completed: 0, percent: 0 } }),
          {} as Record<MuscleGroup, MuscleVolume>
        ),
        maxCompleted: 0,
        totals,
        dailyTotals: { ...dailyTotals, percent: emptyDailyPercent },
        scope: "CLIENT",
        subjectName: null,
        empty: true,
      };
    }

    subjectName = client.name;
    scope = "CLIENT";
    tasks = await prisma.clientTask.findMany({
      where: {
        clientId: client.id,
        OR: [
          { updatedAt: { gte: since } },
          { createdAt: { gte: since } },
          { exercises: { some: { updatedAt: { gte: since } } } },
        ],
      },
      select: {
        trainingType: true,
        daysOfWeek: true,
        dailyDone: true,
        exercises: {
          take: MAX_HEATMAP_EXERCISES_PER_TASK + 1,
          select: {
            sets: true,
            setsProgress: true,
            template: { select: { primaryMuscle: true, secondaryMuscles: true } },
          },
          orderBy: { order: "asc" },
        },
      },
      take: MAX_HEATMAP_TASKS + 1,
      orderBy: { id: "asc" },
    });
    assertHeatmapCapacity(tasks);
  } else {
    scope = role === "ADMIN" ? "ADMIN" : "PROVIDER";
    tasks = await prisma.clientTask.findMany({
      where: {
        ...(role === "ADMIN" ? {} : { ownerId: userId }),
        OR: [
          { updatedAt: { gte: since } },
          { createdAt: { gte: since } },
          { exercises: { some: { updatedAt: { gte: since } } } },
        ],
      },
      select: {
        trainingType: true,
        daysOfWeek: true,
        dailyDone: true,
        exercises: {
          take: MAX_HEATMAP_EXERCISES_PER_TASK + 1,
          select: {
            sets: true,
            setsProgress: true,
            template: { select: { primaryMuscle: true, secondaryMuscles: true } },
          },
          orderBy: { order: "asc" },
        },
      },
      take: MAX_HEATMAP_TASKS + 1,
      orderBy: { id: "asc" },
    });
    assertHeatmapCapacity(tasks);
  }

  totals.tasks = tasks.length;

  for (const task of tasks) {
    const taskDays = parseDaysOfWeek(task.daysOfWeek);
    const dailyDone = parseDailyDone(task.dailyDone);
    const fallbackMuscle =
      TRAINING_TYPE_TO_MUSCLE[normalizeTrainingType(task.trainingType)] ?? "OUTRO";

    for (const exercise of task.exercises) {
      totals.exercises += 1;
      const muscle = exercise.template?.primaryMuscle
        ? normalizeMuscleGroup(exercise.template.primaryMuscle)
        : fallbackMuscle;
      const secondary = parseSecondaryMuscles(exercise.template?.secondaryMuscles ?? null);

      const setsProgress = resolveSetsProgress(exercise.setsProgress, today);
      const setsCount = getSetsCount(exercise, setsProgress);

      const { planned, completed } = computeExerciseSets(
        setsCount,
        setsProgress,
        taskDays,
        dailyDone
      );
      const { planned: todayPlanned, completed: todayCompleted } = computeExerciseSetsForDay(
        setsCount,
        setsProgress,
        taskDays,
        dailyDone,
        today
      );

      accumulateVolume(volumes, muscle, planned, completed, 1);
      for (const sec of secondary) {
        accumulateVolume(volumes, sec, planned, completed, 0.5);
      }

      totals.planned += planned;
      totals.completed += completed;
      dailyTotals.planned += todayPlanned;
      dailyTotals.completed += todayCompleted;
    }
  }

  const maxCompleted = Math.max(...Object.values(volumes).map((v) => v.completed), 0);

  const finalVolumes = Object.fromEntries(
    Object.entries(volumes).map(([muscle, value]) => {
      const percent = value.planned > 0 ? Math.min(100, Math.round((value.completed / value.planned) * 100)) : 0;
      return [muscle, { ...value, percent }];
    })
  ) as Record<MuscleGroup, MuscleVolume>;

  const empty = totals.planned === 0 && totals.completed === 0;

  const dailyPercent = dailyTotals.planned > 0
    ? Math.min(100, Math.round((dailyTotals.completed / dailyTotals.planned) * 100))
    : 0;

  return {
    volumes: finalVolumes,
    maxCompleted,
    totals,
    dailyTotals: { ...dailyTotals, percent: dailyPercent },
    scope,
    subjectName,
    empty,
  };
}

export const MUSCLE_DISPLAY = MUSCLE_GROUPS.map((muscle) => ({
  muscle,
  label: MUSCLE_LABELS[muscle],
  trainingLabel: TRAINING_TYPE_LABELS[muscle as keyof typeof TRAINING_TYPE_LABELS] ?? MUSCLE_LABELS[muscle],
}));

/**
 * Obtém o snapshot de heatmap para um cliente específico.
 * Usado por providers para visualizar o progresso de clientes individuais.
 */
export async function getHeatmapSnapshotForClient(options: {
  clientId: number;
  client?: { id: number; name: string | null };
  rangeDays?: number;
}): Promise<HeatmapSnapshot> {
  const { clientId, rangeDays = 30 } = options;
  const minRange = Number.isFinite(rangeDays) && rangeDays > 0
    ? Math.min(rangeDays, MAX_HEATMAP_RANGE_DAYS)
    : 30;
  const since = new Date(Date.now() - minRange * 24 * 60 * 60 * 1000);

  const totals = { tasks: 0, exercises: 0, planned: 0, completed: 0 };
  const today = getTodayDayKey();
  const dailyTotals = { day: today, planned: 0, completed: 0 };

  // Busca o cliente
  const client = options.client ?? await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, name: true },
  });

  if (!client) {
    return {
      volumes: MUSCLE_GROUPS.reduce(
        (acc, muscle) => ({ ...acc, [muscle]: { planned: 0, completed: 0, percent: 0 } }),
        {} as Record<MuscleGroup, MuscleVolume>
      ),
      maxCompleted: 0,
      totals,
      dailyTotals: { ...dailyTotals, percent: 0 },
      scope: "CLIENT",
      subjectName: null,
      empty: true,
    };
  }

  const tasks = await prisma.clientTask.findMany({
    where: {
      clientId: client.id,
      OR: [
        { updatedAt: { gte: since } },
        { createdAt: { gte: since } },
        { exercises: { some: { updatedAt: { gte: since } } } },
      ],
    },
    select: {
      trainingType: true,
      daysOfWeek: true,
      dailyDone: true,
      exercises: {
        take: MAX_HEATMAP_EXERCISES_PER_TASK + 1,
        select: {
          sets: true,
          setsProgress: true,
          template: { select: { primaryMuscle: true, secondaryMuscles: true } },
        },
        orderBy: { order: "asc" },
      },
    },
    take: MAX_HEATMAP_TASKS + 1,
    orderBy: { id: "asc" },
  });
  assertHeatmapCapacity(tasks);
  return buildClientHeatmapSnapshot(client.name, tasks);
}

/** Fetches and calculates heatmaps for multiple clients with one task query. */
export async function getHeatmapSnapshotsForClients(options: {
  clientIds: number[];
  ownerId: string;
  rangeDays?: number;
}): Promise<Array<{ clientId: number; snapshot: HeatmapSnapshot }>> {
  const clientIds = [...new Set(options.clientIds)];
  if (clientIds.length === 0) return [];

  const clients = await prisma.client.findMany({
    where: { id: { in: clientIds }, ownerId: options.ownerId },
    select: { id: true, name: true },
  });
  if (clients.length === 0) return [];

  const rangeDays = Number.isFinite(options.rangeDays) && (options.rangeDays ?? 0) > 0
    ? Math.min(options.rangeDays!, MAX_HEATMAP_RANGE_DAYS)
    : 30;
  const since = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000);
  const tasks = await prisma.clientTask.findMany({
    where: {
      ownerId: options.ownerId,
      clientId: { in: clients.map(client => client.id) },
      OR: [
        { updatedAt: { gte: since } },
        { createdAt: { gte: since } },
        { exercises: { some: { updatedAt: { gte: since } } } },
      ],
    },
    select: {
      clientId: true,
      trainingType: true,
      daysOfWeek: true,
      dailyDone: true,
      exercises: {
        take: MAX_HEATMAP_EXERCISES_PER_TASK + 1,
        select: {
          sets: true,
          setsProgress: true,
          template: { select: { primaryMuscle: true, secondaryMuscles: true } },
        },
        orderBy: { order: "asc" },
      },
    },
    take: MAX_HEATMAP_TASKS + 1,
    orderBy: [{ clientId: "asc" }, { id: "asc" }],
  });
  assertHeatmapCapacity(tasks);

  const tasksByClient = new Map<number, ClientHeatmapTask[]>();
  for (const task of tasks) {
    const clientTasks = tasksByClient.get(task.clientId) ?? [];
    clientTasks.push(task);
    tasksByClient.set(task.clientId, clientTasks);
  }

  return clients.map(client => ({
    clientId: client.id,
    snapshot: buildClientHeatmapSnapshot(client.name, tasksByClient.get(client.id) ?? []),
  }));
}

export const MAX_HEATMAP_RANGE_DAYS = 365;

export function parseHeatmapRange(rangeParam: string | null): number | null {
  if (rangeParam === null || rangeParam.trim() === "") return 30;
  const rangeDays = Number(rangeParam);
  if (!Number.isInteger(rangeDays) || rangeDays < 1 || rangeDays > MAX_HEATMAP_RANGE_DAYS) {
    return null;
  }
  return rangeDays;
}


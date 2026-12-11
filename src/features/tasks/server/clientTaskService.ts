// src/features/tasks/server/clientTaskService.ts
import { prisma } from "@/lib/prisma";
import type { Role } from "@/features/auth/roles";
import { Prisma } from "@/generated/prisma/client";
import { normalizeTrainingType } from "@/lib/trainingTypes";
import { parseDaysOfWeek, parseDailyDone, parseSetsProgress, type DayKey } from "@/lib/schemas";
import { notifyNewTask } from "@/lib/pushNotifications";
import { getExerciseSetCount } from "@/lib/exerciseSetCount";

// ... (listClientTasksForOwner, listClientTasksForUserOrOwner, createClientTaskForOwner, etc mantidos...)

export async function listClientTasksForOwner(options: {
  ownerId: string;
  clientId: number;
}) {
  const { ownerId, clientId } = options;
  const client = await prisma.client.findFirst({ where: { id: clientId, ownerId } });
  if (!client) return null;
  return await prisma.clientTask.findMany({
    where: { clientId, ownerId },
    orderBy: { createdAt: "desc" },
  });
}

export async function listClientTasksForUserOrOwner(options: {
  requesterId: string;
  requesterRole?: Role | null;
  clientId: number;
}) {
  const { requesterId, requesterRole, clientId } = options;

  const client = await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, ownerId: true, authUserId: true },
  });

  if (!client) throw new Error("CLIENT_NOT_FOUND");

  const isProviderOwner = client.ownerId === requesterId;
  const isTheClient = client.authUserId === requesterId;
  const isAdmin = requesterRole === "ADMIN";

  if (!isProviderOwner && !isTheClient && !isAdmin) {
    throw new Error("FORBIDDEN");
  }

  const tasks = await prisma.clientTask.findMany({
    where: { clientId },
    orderBy: { createdAt: "desc" },
    include: {
      exercises: {
        include: { template: true },
        orderBy: { order: "asc" },
      },
      feedbackThreads: {
        include: {
          trainer: { select: { id: true, name: true } },
          messages: { orderBy: { createdAt: "desc" }, take: 1 },
        },
      },
    },
  });

  const safeTasks = tasks.map((task) => {
    const rawDaily = task.dailyDone && typeof task.dailyDone === "object" ? (task.dailyDone as Record<string, boolean>) : {};
    const threads = task.feedbackThreads ?? [];
    const threadForOwner = threads.find((th) => String(th.trainerId) === String(client.ownerId)) ?? threads[0];

    let feedbackSummary = null;
    if (threadForOwner && threadForOwner.messages && threadForOwner.messages.length > 0) {
      const last = threadForOwner.messages[0];
      feedbackSummary = {
        threadId: threadForOwner.id,
        lastMessageContent: String(last.content ?? ""),
        lastMessageIsFromClient: !!last.isFromClient,
        lastMessageAt: new Date(last.createdAt).toISOString(),
        trainerName: threadForOwner.trainer?.name ?? null,
      };
    }

    return {
      ...task,
      daysOfWeek: parseDaysOfWeek(task.daysOfWeek),
      dailyDone: rawDaily,
      exercises: task.exercises.map((ex) => ({
        ...ex,
        setsProgress: parseSetsProgress(ex.setsProgress),
      })),
      feedbackSummary,
    };
  });

  return safeTasks;
}

export type CreateClientTaskInput = {
  ownerId: string;
  clientId: number;
  title: string;
  description?: string | null;
  daysOfWeek?: unknown;
  trainingType?: unknown;
};

export async function createClientTaskForOwner(input: CreateClientTaskInput) {
  const { ownerId, clientId, title, description, daysOfWeek, trainingType } = input;
  const client = await prisma.client.findFirst({ where: { id: clientId, ownerId } });
  if (!client) throw new Error("CLIENT_NOT_FOUND");

  const normalizedDays = parseDaysOfWeek(daysOfWeek);

  const task = await prisma.clientTask.create({
    data: {
      title: title.trim(),
      description: description?.trim() || null,
      clientId,
      ownerId,
      trainingType: normalizeTrainingType(trainingType),
      daysOfWeek: normalizedDays.length > 0 ? normalizedDays : undefined,
    },
  });

  // --- Push Notification ---
  // Notifica o cliente se tiver login associado
  if (client.authUserId) {
    notifyNewTask(client.authUserId, title.trim(), task.id)
      .catch((err) => console.error("[Push] Erro ao notificar nova tarefa:", err));
  }

  return task;
}

export type UpdateClientTaskInput = {
  id: number;
  ownerId: string;
  title?: string;
  description?: string | null;
  daysOfWeek?: unknown;
  trainingType?: unknown;
};

export async function updateClientTaskForOwner(input: UpdateClientTaskInput) {
  const { id, ownerId, title, description, daysOfWeek, trainingType } = input;
  const existing = await prisma.clientTask.findUnique({
    where: { id },
    include: { client: { select: { ownerId: true } } }
  });

  if (!existing) throw new Error("TASK_NOT_FOUND");

  // Permite se for o dono da task OU o dono do cliente (Provider)
  const isOwner = existing.ownerId === ownerId;
  const isClientOwner = existing.client?.ownerId === ownerId;

  if (!isOwner && !isClientOwner) throw new Error("TASK_NOT_FOUND");

  const data: Parameters<typeof prisma.clientTask.update>[0]["data"] = {};
  if (title !== undefined) data.title = title.trim();
  if (description !== undefined) data.description = description === null ? null : description.trim();
  if (trainingType !== undefined) data.trainingType = trainingType === null ? "GERAL" : normalizeTrainingType(trainingType);
  if (daysOfWeek !== undefined) {
    const normalizedDays = parseDaysOfWeek(daysOfWeek);
    data.daysOfWeek = normalizedDays.length > 0 ? normalizedDays : Prisma.JsonNull;
  }

  return await prisma.clientTask.update({ where: { id }, data });
}

export async function deleteClientTaskForOwner(options: { id: number; ownerId: string }) {
  const { id, ownerId } = options;
  const existing = await prisma.clientTask.findUnique({
    where: { id },
    include: { client: { select: { ownerId: true } } }
  });

  if (!existing) throw new Error("TASK_NOT_FOUND");

  const isOwner = existing.ownerId === ownerId;
  const isClientOwner = existing.client?.ownerId === ownerId;

  if (!isOwner && !isClientOwner) throw new Error("TASK_NOT_FOUND");

  await prisma.clientTask.delete({ where: { id } });
}

export async function toggleTaskDayDone(options: {
  taskId: number;
  userId: string;
  day: string;
  done: boolean;
}) {
  const { taskId, userId, day, done } = options;
  const safeDay = day as DayKey;
  return prisma.$transaction(async (tx) => {
    // Serialize changes to one task so concurrent repeats cannot award twice.
    const locked = await tx.$queryRaw<Array<{ id: number }>>`
      SELECT "id" FROM "ClientTask" WHERE "id" = ${taskId} FOR UPDATE
    `;
    if (locked.length === 0) throw new Error("TASK_NOT_FOUND");

    const task = await tx.clientTask.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        ownerId: true,
        dailyDone: true,
        daysOfWeek: true,
        done: true,
        trainingType: true,
        client: { select: { authUserId: true } },
      },
    });
    if (!task) throw new Error("TASK_NOT_FOUND");
    const isProviderOwner = task.ownerId === userId;
    const isClientOwner = task.client?.authUserId === userId;
    if (!isProviderOwner && !isClientOwner) throw new Error("FORBIDDEN");

    // Normalize legacy formats before checking whether this changes state.
    const normalizedDaily = parseDailyDone(task.dailyDone);
    const scheduledDays = parseDaysOfWeek(task.daysOfWeek);
    const isUnscheduledTask = scheduledDays.length === 0;
    if (normalizedDaily[safeDay] === done && (!isUnscheduledTask || task.done === done)) {
      return { task, changed: false, gamificationJobId: null };
    }

    const newDailyDone = { ...normalizedDaily, [safeDay]: done };
    const allDone = scheduledDays.length > 0
      ? scheduledDays.every((scheduledDay) => newDailyDone[scheduledDay] === true)
      : done;

    const updatedTask = await tx.clientTask.update({
      where: { id: taskId },
      data: { dailyDone: newDailyDone as Prisma.InputJsonValue, done: allDone },
    });

    let gamificationJobId: string | null = null;
    if (done) {
      const now = new Date();
      const dayStamp = now.toISOString().slice(0, 10).replaceAll("-", "");
      gamificationJobId = `task-day-reward:${taskId}:${dayStamp}`;
      await tx.backgroundJob.createMany({
        data: [{
          id: gamificationJobId,
          type: "client-task.day-reward",
          payload: {
            taskId,
            userId,
            trainingType: task.trainingType,
          },
          runAt: now,
        }],
        skipDuplicates: true,
      });
    }

    return { task: updatedTask, changed: true, gamificationJobId };
  });
}

export async function getTaskWithExercisesForUserView(taskId: number) {
  return prisma.clientTask.findUnique({
    where: { id: taskId },
    include: {
      client: true,
      exercises: { include: { template: true }, orderBy: { order: "asc" } },
    },
  });
}
export async function getClientTaskById(taskId: number) {
  return prisma.clientTask.findUnique({ where: { id: taskId } });
}
export async function getClientTaskExerciseById(exerciseId: number) {
  return prisma.clientTaskExercise.findUnique({ where: { id: exerciseId } });
}

export async function createClientTaskExerciseForTask(
  taskId: number,
  payload: ClientTaskExercisePayload,
) {
  const {
    exerciseTemplateId,
    customName,
    customDescription,
    sets,
    repsMin,
    repsMax,
    restSeconds,
    tempo,
    loadSuggestion,
    order,
    exerciseType,
    exerciseTypeConfig,
    supersetGroupId,
    supersetOrder,
  } = payload;
  const maxOrder = await prisma.clientTaskExercise.aggregate({
    _max: { order: true },
    where: { clientTaskId: taskId },
  });

  return await prisma.clientTaskExercise.create({
    data: {
      clientTaskId: taskId,
      exerciseTemplateId: exerciseTemplateId ?? null,
      customName: customName && typeof customName === "string" ? customName.trim() : "Exercício",
      customDescription: customDescription?.trim() || null,
      sets: Number.isFinite(sets as number) ? (sets as number) : 3,
      repsMin: Number.isFinite(repsMin as number) ? (repsMin as number) : 8,
      repsMax: Number.isFinite(repsMax as number) ? (repsMax as number) : 12,
      restSeconds: Number.isFinite(restSeconds as number) ? (restSeconds as number) : 60,
      tempo: tempo?.trim() || null,
      loadSuggestion: loadSuggestion?.trim() || null,
      order: typeof order === "number" && Number.isFinite(order) ? order : (maxOrder._max.order ?? 0) + 1,
      exerciseType: (exerciseType as Parameters<typeof prisma.clientTaskExercise.create>[0]["data"]["exerciseType"]) ?? "NORMAL",
      exerciseTypeConfig: (exerciseTypeConfig as Parameters<typeof prisma.clientTaskExercise.create>[0]["data"]["exerciseTypeConfig"]) ?? undefined,
      supersetGroupId: supersetGroupId ?? null,
      supersetOrder: supersetOrder ?? null,
    },
    include: { template: true },
  });
}

export type ClientTaskExercisePayload = {
  exerciseTemplateId?: number | null;
  customName?: string | null;
  customDescription?: string | null;
  sets?: number;
  repsMin?: number;
  repsMax?: number;
  restSeconds?: number | null;
  tempo?: string | null;
  loadSuggestion?: string | null;
  order?: number | null;
  // Novos campos para tipos de exercício
  exerciseType?: string | null;
  exerciseTypeConfig?: Record<string, unknown> | null;
  supersetGroupId?: string | null;
  supersetOrder?: number | null;
};

// FIX: Atualiza o exercício permitindo limpar campos (NULL)
export async function updateClientTaskExerciseForTask(
  taskId: number,
  exerciseId: number,
  payload: ClientTaskExercisePayload,
) {
  const {
    exerciseTemplateId,
    customName,
    customDescription,
    sets,
    repsMin,
    repsMax,
    restSeconds,
    tempo,
    loadSuggestion,
    order,
    exerciseType,
    exerciseTypeConfig,
    supersetGroupId,
    supersetOrder,
  } = payload;

  const data: Parameters<typeof prisma.clientTaskExercise.update>[0]["data"] = { clientTaskId: taskId };

  if (exerciseTemplateId !== undefined) {
    data.exerciseTemplateId = exerciseTemplateId; // null é aceito
  }

  if (customName !== undefined) {
    data.customName = customName && customName.trim() ? customName.trim() : "Exercício";
  }

  if (customDescription !== undefined) {
    data.customDescription = customDescription === null ? null : customDescription.trim();
  }

  if (sets !== undefined) data.sets = Number.isFinite(sets) ? sets : 3;
  if (repsMin !== undefined) data.repsMin = Number.isFinite(repsMin) ? repsMin : 8;
  if (repsMax !== undefined) data.repsMax = Number.isFinite(repsMax) ? repsMax : 12;

  if (restSeconds !== undefined) {
    data.restSeconds = restSeconds === null ? null : (Number.isFinite(restSeconds) ? restSeconds : 60);
  }

  if (tempo !== undefined) {
    data.tempo = tempo === null ? null : tempo.trim();
  }

  if (loadSuggestion !== undefined) {
    data.loadSuggestion = loadSuggestion === null ? null : loadSuggestion.trim();
  }

  if (typeof order === "number" && Number.isFinite(order)) {
    data.order = order;
  }

  // Campos de tipo de exercício
  if (exerciseType !== undefined) {
    data.exerciseType = exerciseType as Parameters<typeof prisma.clientTaskExercise.update>[0]["data"]["exerciseType"];
  }

  if (exerciseTypeConfig !== undefined) {
    data.exerciseTypeConfig = exerciseTypeConfig as Parameters<typeof prisma.clientTaskExercise.update>[0]["data"]["exerciseTypeConfig"];
  }

  if (supersetGroupId !== undefined) {
    data.supersetGroupId = supersetGroupId;
  }

  if (supersetOrder !== undefined) {
    data.supersetOrder = supersetOrder;
  }

  return await prisma.clientTaskExercise.update({
    where: { id: exerciseId },
    data,
    include: { template: true },
  });
}

export async function deleteClientTaskExerciseById(exerciseId: number) {
  await prisma.clientTaskExercise.delete({ where: { id: exerciseId } });
}

export async function updateExerciseSetsProgressForClient(options: {
  exerciseId: number;
  userId: string;
  dayKey: string;
  setIndex: number;
  done: boolean;
}) {
  const { exerciseId, userId, dayKey, setIndex, done } = options;
  const exercise = await prisma.clientTaskExercise.findUnique({
    where: { id: exerciseId },
    include: { clientTask: { include: { client: true } } },
  });
  if (!exercise) throw new Error("NOT_FOUND");
  if (!exercise.clientTask?.client?.authUserId || exercise.clientTask.client.authUserId !== userId) {
    throw new Error("FORBIDDEN");
  }

  const totalSets = getExerciseSetCount("NORMAL", null, exercise.sets ?? 1);
  if (totalSets === null) throw new Error("INVALID_SET_COUNT");
  const upperDay = dayKey.toUpperCase();
  const storedProgress = exercise.setsProgress && typeof exercise.setsProgress === "object" && !Array.isArray(exercise.setsProgress)
    ? exercise.setsProgress as Record<string, unknown>
    : {};
  const existing: Record<string, boolean[]> = {};
  for (const [day, progress] of Object.entries(storedProgress)) {
    if (Array.isArray(progress)) {
      existing[day] = progress.slice(0, totalSets).filter((value): value is boolean => typeof value === "boolean");
    }
  }

  let arr = Array.isArray(existing[upperDay]) ? existing[upperDay].slice(0, totalSets) : Array(totalSets).fill(false);
  if (arr.length < totalSets) arr = [...arr, ...Array(totalSets - arr.length).fill(false)];
  else if (arr.length > totalSets) arr = arr.slice(0, totalSets);

  if (setIndex < 0 || setIndex >= totalSets) throw new Error("INVALID_SET_INDEX");
  arr[setIndex] = done;

  const nextMap: Record<string, boolean[]> = { ...existing, [upperDay]: arr };
  const updated = await prisma.clientTaskExercise.update({
    where: { id: exerciseId },
    data: { setsProgress: nextMap as Record<string, boolean[]> },
  });

  return { id: updated.id, setsProgress: updated.setsProgress as Record<string, boolean[]> | null };
}

// src/app/api/client-task-exercises/[id]/sets-progress/route.ts
// Client updates the sets progress for an exercise on a given day.
// Sweep 3: rate limit + audit.

import type { NextRequest } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { invalidateTaskExercisesCache as invalidateCache } from "@/lib/redis";
import { apiHandler } from "@/lib/api-handler";
import { parseBody } from "@/lib/api-utils";
import { assertSameOrigin } from "@/lib/csrf";
import { jsonError, badRequest, forbidden, ok, notFound } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { createRequestContext } from "@/lib/requestContext";
import { logAudit } from "@/lib/audit";
import { getExerciseSetCount } from "@/lib/exerciseSetCount";

type RouteContext = { params: Promise<{ id: string }> };

const dayOfWeekApiEnum = z.enum(["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"]);
const dayKeyEnum = z.enum([
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]);

// Compat: o front antigo manda { day, setIndex, done }
// Novo formato: { dayOfWeek, setsDone }
const payloadSchema = z.union([
  z.object({
    dayOfWeek: dayOfWeekApiEnum,
    setsDone: z.number().int().nonnegative(),
  }),
  z.object({
    day: dayKeyEnum,
    setIndex: z.number().int().nonnegative(),
    done: z.boolean(),
  }),
]);

const progressDayKeys = new Set([
  "SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT",
  "SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY",
]);

function readBoundedProgress(raw: unknown, totalSets: number): Record<string, boolean[] | number> {
  let value = raw;
  if (typeof value === "string") {
    try { value = JSON.parse(value); } catch { return {}; }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};

  const safe: Record<string, boolean[] | number> = {};
  for (const [day, progress] of Object.entries(value)) {
    if (!progressDayKeys.has(day)) continue;
    if (Array.isArray(progress)) {
      safe[day] = progress.slice(0, totalSets).filter((item): item is boolean => typeof item === "boolean");
    } else if (typeof progress === "number" && Number.isFinite(progress)) {
      safe[day] = Math.max(0, Math.min(totalSets, Math.floor(progress)));
    }
  }
  return safe;
}



async function PUT_impl(req: NextRequest, context: RouteContext) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const ctx = createRequestContext(req);

  const parsed = await parseBody(req, payloadSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { user } = await requireUser(["CLIENT"]);

  const { id: idStr } = await context.params;
  const exerciseId = Number(idStr);
  if (!exerciseId || Number.isNaN(exerciseId)) return badRequest("Invalid id");

  // Rate limit: progress updates can be spammed
  const rl = await checkRateLimit({
    key: buildRateLimitKey("sets-progress", req, `${user.id}:${exerciseId}`),
    limit: 120,
    windowMs: 60_000,
  });

  if (!rl.ok) {
    await logAudit({
      action: "CLIENT_TASK_EXERCISE_PROGRESS_UPDATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_TASK_EXERCISE",
      targetId: exerciseId,
      requestId: ctx.requestId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { result: "RATE_LIMITED", backend: rl.backend },
    });

    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente em instantes.",
      status: 429,
      requestId: ctx.requestId,
      headers: { ...rateLimitHeaders(rl) },
    });
  }

  // payload compatível (novo e legado)
  const exercise = await prisma.clientTaskExercise.findUnique({
    where: { id: exerciseId },
    select: {
      id: true,
      sets: true,
      setsProgress: true,
      exerciseType: true,
      exerciseTypeConfig: true,
      clientTask: {
        select: {
          id: true,
          clientId: true,
          client: { select: { authUserId: true } },
        },
      },
    },
  });

  if (!exercise || !exercise.clientTask) return notFound("Not found");
  if (exercise.clientTask.client.authUserId !== user.id) return forbidden();

  // Resolve and bounds the persisted set count before allocating progress arrays.
  const exerciseType = exercise.exerciseType ?? "NORMAL";
  const totalSets = getExerciseSetCount(exerciseType, exercise.exerciseTypeConfig, exercise.sets);
  if (totalSets === null) {
    return jsonError({
      code: "invalid_exercise_set_count",
      message: "A configuração de séries deste exercício é inválida. Solicite a correção ao responsável.",
      status: 422,
      requestId: ctx.requestId,
    });
  }
  let updatedProgress: Record<string, boolean[] | number>;
  let dayForAudit: string;
  let setsDoneForAudit: number;

  if ("dayOfWeek" in parsed.data) {
    // Novo formato: { dayOfWeek: "THU", setsDone: 3 }
    const dayOfWeek = parsed.data.dayOfWeek;
    const setsDone = parsed.data.setsDone;

    if (setsDone > totalSets) return badRequest("setsDone exceeds sets");

    // Criar array de booleans a partir do número
    const boolArr = Array.from({ length: totalSets }, (_, i) => i < setsDone);

    const currentProgress = readBoundedProgress(exercise.setsProgress, totalSets);
    updatedProgress = { ...currentProgress, [dayOfWeek]: boolArr };

    dayForAudit = dayOfWeek;
    setsDoneForAudit = setsDone;
  } else {
    // Formato legado: { day: "THURSDAY", setIndex: 0, done: true }
    const dayKey = parsed.data.day;  // THURSDAY, MONDAY, etc
    const setIndex = parsed.data.setIndex;
    const done = parsed.data.done;

    if (setIndex < 0 || setIndex >= totalSets) return badRequest("Invalid setIndex");

    // Ler o progresso atual do banco
    const currentProgress = readBoundedProgress(exercise.setsProgress, totalSets);

    // Obter array atual para este dia, ou criar um novo
    let currentArr: boolean[];
    const existingValue = currentProgress[dayKey];

    if (Array.isArray(existingValue)) {
      // Já é array de booleans
      currentArr = existingValue.slice(0, totalSets);
    } else if (typeof existingValue === "number") {
      // Formato antigo de número - converter para array
      currentArr = Array.from({ length: totalSets }, (_, i) => i < existingValue);
    } else {
      // Não existe - criar array vazio
      currentArr = Array(totalSets).fill(false);
    }

    // Garantir que array tem tamanho correto
    if (currentArr.length < totalSets) {
      currentArr = [...currentArr, ...Array(totalSets - currentArr.length).fill(false)];
    } else if (currentArr.length > totalSets) {
      currentArr = currentArr.slice(0, totalSets);
    }

    // Atualizar o índice específico
    currentArr[setIndex] = done;

    // Salvar com a chave do dia (THURSDAY, não THU)
    updatedProgress = { ...currentProgress, [dayKey]: currentArr };

    dayForAudit = dayKey;
    setsDoneForAudit = currentArr.filter(Boolean).length;
  }

  const updated = await prisma.clientTaskExercise.update({
    where: { id: exerciseId },
    data: { setsProgress: updatedProgress },
    select: { id: true, setsProgress: true },
  });

  if (exercise.clientTask?.id) {
    await invalidateCache(exercise.clientTask.id);
  }



  await logAudit({
    action: "CLIENT_TASK_EXERCISE_PROGRESS_UPDATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "CLIENT_TASK_EXERCISE",
    targetId: exerciseId,
    requestId: ctx.requestId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { dayOfWeek: dayForAudit, setsDone: setsDoneForAudit, result: "OK" },
  });

  return ok(updated, { headers: { ...rateLimitHeaders(rl) } });
}

export const PUT = apiHandler(PUT_impl);

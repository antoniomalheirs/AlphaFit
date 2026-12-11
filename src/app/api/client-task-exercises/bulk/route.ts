import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { badRequest, jsonError, ok } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { getExerciseSetCount, MAX_EXERCISE_SET_PROGRESS } from "@/lib/exerciseSetCount";
import { parseOffsetPagination } from "@/lib/offsetPagination";

type DayKey = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";

function normalizeSetsProgress(raw: unknown, totalSets: number): Record<DayKey, boolean[]> | null {
  if (!raw || typeof raw !== "object" || !Number.isSafeInteger(totalSets) || totalSets <= 0 || totalSets > MAX_EXERCISE_SET_PROGRESS) return null;
  const input = raw as Record<string, unknown>;
  const days: DayKey[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
  const shortDays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
  const isNewFormat = days.some(day =>
    Array.isArray(input[day]) && (input[day] as unknown[]).slice(0, MAX_EXERCISE_SET_PROGRESS + 1).every(value => typeof value === "boolean")
  );
  const result = Object.fromEntries(days.map(day => [day, Array(totalSets).fill(false)])) as Record<DayKey, boolean[]>;

  if (isNewFormat) {
    for (const day of days) {
      const values = input[day];
      if (!Array.isArray(values)) continue;
      const booleans = values.slice(0, totalSets).filter((value): value is boolean => typeof value === "boolean");
      result[day] = [...booleans, ...Array(Math.max(0, totalSets - booleans.length)).fill(false)];
    }
    return result;
  }

  for (const [index, shortDay] of shortDays.entries()) {
    const value = input[shortDay];
    const count = typeof value === "number" && Number.isFinite(value) ? value : 0;
    const completed = Math.max(0, Math.min(totalSets, Math.floor(count)));
    result[days[index]] = Array.from({ length: totalSets }, (_unused, i) => i < completed);
  }

  return result;
}

function parseExerciseConfig(raw: unknown): Record<string, unknown> | null {
  let parsed = raw;
  if (typeof parsed === "string") {
    try { parsed = JSON.parse(parsed); } catch { return null; }
  }
  return parsed && typeof parsed === "object" && !Array.isArray(parsed)
    ? { ...(parsed as Record<string, unknown>) }
    : null;
}

async function GET_impl(req: Request) {
  const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);
  const ctx = createRequestContext(req);
  const rawTaskIds = new URL(req.url).searchParams.get("taskIds");
  if (!rawTaskIds) return badRequest("taskIds é obrigatório");

  const taskIds = [...new Set(rawTaskIds.split(",").map(value => Number(value)))];
  if (taskIds.length === 0 || taskIds.length > 100 || taskIds.some(id => !Number.isInteger(id) || id <= 0)) {
    return badRequest("taskIds deve conter até 100 IDs válidos");
  }
  const params = new URL(req.url).searchParams;
  const pagination = parseOffsetPagination(params, 100);
  if (!pagination) return badRequest("limit deve ser de 1 a 100 e skip deve estar entre 0 e 10000");
  const { limit, skip } = pagination;

  const links = await prisma.clientTaskExercise.findMany({
    where: {
      clientTaskId: { in: taskIds },
      ...(user.role === "PROVIDER" ? {
        clientTask: { ownerId: user.id, client: { ownerId: user.id } },
      } : {}),
      ...(user.role === "CLIENT" ? { clientTask: { client: { authUserId: user.id } } } : {}),
    },
    orderBy: [{ clientTaskId: "asc" }, { order: "asc" }, { id: "asc" }],
    take: limit,
    skip,
    select: {
      id: true,
      clientTaskId: true,
      order: true,
      exerciseTemplateId: true,
      customName: true,
      customDescription: true,
      sets: true,
      setsProgress: true,
      repsMin: true,
      repsMax: true,
      restSeconds: true,
      tempo: true,
      loadSuggestion: true,
      exerciseType: true,
      exerciseTypeConfig: true,
      supersetGroupId: true,
      supersetOrder: true,
      template: { select: { id: true, name: true, primaryMuscle: true, ownerId: true, isPublic: true } },
      clientTask: { select: { ownerId: true } },
    },
  });

  const setCounts = new Map(links.map(link => [
    link.id,
    getExerciseSetCount(link.exerciseType, link.exerciseTypeConfig, link.sets),
  ]));
  if ([...setCounts.values()].some((count) => count === null)) {
    return jsonError({
      code: "invalid_exercise_set_count",
      message: "A configuração de séries de um exercício é inválida. Atualize o exercício antes de continuar.",
      status: 422,
      requestId: ctx.requestId,
    });
  }

  const configs = new Map(links.map(link => [link.id, parseExerciseConfig(link.exerciseTypeConfig)]));
  const pairedTemplateIds = links.flatMap(link => {
    const config = configs.get(link.id);
    if (link.exerciseType !== "SUPERSET" || !config) return [];
    const pairedId = Number(config.pairedExerciseId);
    return Number.isInteger(pairedId) && pairedId > 0 ? [pairedId] : [];
  });
  const pairedTemplates = pairedTemplateIds.length
    ? await prisma.exerciseTemplate.findMany({
        where: { id: { in: pairedTemplateIds } },
        select: { id: true, primaryMuscle: true, ownerId: true, isPublic: true },
      })
    : [];
  const pairedTemplateById = new Map(pairedTemplates.map(template => [template.id, template]));

  const items = links.map(link => {
    const config = configs.get(link.id) ?? null;
    const exerciseType = link.exerciseType ?? "NORMAL";
    const realSets = setCounts.get(link.id) ?? 0;

    if (exerciseType === "SUPERSET" && config) {
      const pairedId = Number(config.pairedExerciseId);
      delete config.pairedExercisePrimaryMuscle;
      const pairedTemplate = pairedTemplateById.get(pairedId);
      if (pairedTemplate && (user.role === "ADMIN" || pairedTemplate.isPublic || pairedTemplate.ownerId === link.clientTask.ownerId)) {
        config.pairedExercisePrimaryMuscle = pairedTemplate.primaryMuscle;
      } else if (config.pairedExerciseId !== undefined) {
        delete config.pairedExerciseId;
      }
    }

    return {
      id: link.id,
      clientTaskId: link.clientTaskId,
      exerciseTemplateId: link.template && (user.role === "ADMIN" || link.template.isPublic || link.template.ownerId === link.clientTask.ownerId)
        ? link.exerciseTemplateId
        : null,
      customName: link.customName.trim() || (link.template && (user.role === "ADMIN" || link.template.isPublic || link.template.ownerId === link.clientTask.ownerId) ? link.template.name : null) || "Exercício",
      customDescription: link.customDescription,
      sets: link.sets,
      setsProgress: normalizeSetsProgress(link.setsProgress, realSets),
      repsMin: link.repsMin,
      repsMax: link.repsMax,
      restSeconds: link.restSeconds,
      tempo: link.tempo,
      loadSuggestion: link.loadSuggestion,
      order: link.order,
      exerciseType,
      exerciseTypeConfig: config,
      supersetGroupId: link.supersetGroupId,
      supersetOrder: link.supersetOrder,
      template: link.template && (user.role === "ADMIN" || link.template.isPublic || link.template.ownerId === link.clientTask.ownerId)
        ? { id: link.template.id, name: link.template.name, primaryMuscle: link.template.primaryMuscle, description: null, imageUrl: null, videoUrl: null }
        : null,
    };
  });

  return ok(items, { requestId: ctx.requestId });
}

export const GET = apiHandler(GET_impl);

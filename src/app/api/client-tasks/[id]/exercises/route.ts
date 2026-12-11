import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { badRequest, jsonError, ok } from "@/lib/httpResponses";
import { parseBody, parseIntParam } from "@/lib/api-utils";
import { assertSameOrigin } from "@/lib/csrf";
import { createRequestContext } from "@/lib/requestContext";
import { z } from "zod";
import { getExerciseSetCount, MAX_EXERCISE_SET_PROGRESS } from "@/lib/exerciseSetCount";
import { exerciseTypeConfigSchema } from "@/lib/exerciseTypeConfigSchema";
import {
  getTaskExercisesCacheKey,
  getTaskExercisesCacheVersion,
  getFromCache,
  setCache,
  invalidateTaskExercisesCache as invalidateCache,
} from "@/lib/redis";

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

function getLinkIdFromUrl(req: Request): number | null {
  try {
    const url = new URL(req.url);
    const v = url.searchParams.get("linkId");
    if (!v) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

type DayKey =
  | "MONDAY"
  | "TUESDAY"
  | "WEDNESDAY"
  | "THURSDAY"
  | "FRIDAY"
  | "SATURDAY"
  | "SUNDAY";

const DAYKEY_TO_SHORT: Record<
  DayKey,
  "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN"
> = {
  MONDAY: "MON",
  TUESDAY: "TUE",
  WEDNESDAY: "WED",
  THURSDAY: "THU",
  FRIDAY: "FRI",
  SATURDAY: "SAT",
  SUNDAY: "SUN",
};

const SHORT_TO_DAYKEY: Record<
  "MON" | "TUE" | "WED" | "THU" | "FRI" | "SAT" | "SUN",
  DayKey
> = {
  MON: "MONDAY",
  TUE: "TUESDAY",
  WED: "WEDNESDAY",
  THU: "THURSDAY",
  FRI: "FRIDAY",
  SAT: "SATURDAY",
  SUN: "SUNDAY",
};

const TASK_EXERCISES_PAGE_SIZE = 100;
const MAX_TASK_EXERCISES_SKIP = 1_000_000;

function normalizeSetsProgress(
  raw: unknown,
  totalSets: number | null | undefined
): Record<DayKey, boolean[]> | null {
  const sets = typeof totalSets === "number" && totalSets > 0 ? totalSets : 0;
  if (!raw || typeof raw !== "object" || !Number.isSafeInteger(sets) || sets <= 0 || sets > MAX_EXERCISE_SET_PROGRESS) return null;

  const obj = raw as Record<string, unknown>;

  const looksNew = Object.keys(obj).some(
    (k) =>
      k in DAYKEY_TO_SHORT &&
      Array.isArray(obj[k]) &&
      (obj[k] as unknown[]).slice(0, MAX_EXERCISE_SET_PROGRESS + 1).every((v) => typeof v === "boolean")
  );

  const out: Record<DayKey, boolean[]> = {
    MONDAY: Array(sets).fill(false),
    TUESDAY: Array(sets).fill(false),
    WEDNESDAY: Array(sets).fill(false),
    THURSDAY: Array(sets).fill(false),
    FRIDAY: Array(sets).fill(false),
    SATURDAY: Array(sets).fill(false),
    SUNDAY: Array(sets).fill(false),
  };

  if (looksNew) {
    (Object.keys(DAYKEY_TO_SHORT) as DayKey[]).forEach((day) => {
      const v = obj[day];
      if (Array.isArray(v)) {
        const arr = (v as unknown[]).slice(0, sets).filter(
          (x) => typeof x === "boolean"
        ) as boolean[];
        out[day] = [
          ...arr,
          ...Array(Math.max(0, sets - arr.length)).fill(false),
        ];
      }
    });
    return out;
  }

  (Object.keys(SHORT_TO_DAYKEY) as (keyof typeof SHORT_TO_DAYKEY)[]).forEach(
    (short) => {
      const v = obj[short];
      const n = typeof v === "number" && Number.isFinite(v) ? v : 0;
      const day = SHORT_TO_DAYKEY[short];
      const capped = Math.max(0, Math.min(sets, Math.floor(n)));
      out[day] = Array.from(
        { length: sets },
        (_x, idx) => idx < capped
      );
    }
  );

  return out;
}

/* -------------------------------------------------------------------------- */
/* GET – LISTAR                                                                */
/* -------------------------------------------------------------------------- */

async function GET_impl(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);
  const ctx = createRequestContext(req);

  const { id } = await context.params;
  const taskId = parseIntParam(id, "id");

  const params = new URL(req.url).searchParams;
  const requestedLimit = Number(params.get("limit") ?? TASK_EXERCISES_PAGE_SIZE);
  const requestedSkip = Number(params.get("skip") ?? 0);
  if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
    return badRequest("limit deve ser um inteiro positivo");
  }
  if (
    !Number.isSafeInteger(requestedSkip) ||
    requestedSkip < 0 ||
    requestedSkip > MAX_TASK_EXERCISES_SKIP
  ) {
    return badRequest(`skip deve estar entre 0 e ${MAX_TASK_EXERCISES_SKIP}`);
  }
  const limit = Math.min(requestedLimit, TASK_EXERCISES_PAGE_SIZE);
  const skip = requestedSkip;

  const task = await prisma.clientTask.findUnique({
    where: { id: taskId },
    select: { id: true, ownerId: true, client: { select: { authUserId: true } } },
  });

  if (!task)
    return jsonError({
      code: "not_found",
      message: "Not found",
      status: 404,
      requestId: ctx.requestId,
    });

  if (
    (user.role === "CLIENT" && task.client?.authUserId !== user.id) ||
    (user.role === "PROVIDER" && task.ownerId !== user.id)
  ) {
    return jsonError({
      code: "not_found",
      message: "Not found",
      status: 404,
      requestId: ctx.requestId,
    });
  }

  const cacheVersion = await getTaskExercisesCacheVersion(taskId);
  const cacheKey = cacheVersion === null
    ? null
    : getTaskExercisesCacheKey(taskId, cacheVersion, limit, skip);
  const cached = cacheKey ? await getFromCache<unknown[]>(cacheKey) : null;
  if (cached) {
    const cacheIsSafe = Array.isArray(cached) && cached.every((entry) => {
      if (!entry || typeof entry !== "object") return false;
      const item = entry as Record<string, unknown>;
      return getExerciseSetCount(item.exerciseType as string | null | undefined, item.exerciseTypeConfig, item.sets) !== null;
    });
    if (cacheIsSafe) return ok(cached, { requestId: ctx.requestId });
    if (cacheKey) await invalidateCache(taskId);
  }

  const links = await prisma.clientTaskExercise.findMany({
    where: { clientTaskId: taskId },
    orderBy: [{ order: "asc" }, { id: "asc" }],
    take: limit,
    skip,
    select: {
      id: true,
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
    },
  });

  // 1. Coletar IDs de templates principais
  const templateIds = links
    .map((l) => l.exerciseTemplateId)
    .filter((v): v is number => typeof v === "number");

  // 2. Coletar IDs de exercícios pareados (Superset)
  const pairedTemplateIds: number[] = [];
  links.forEach((l) => {
    if (l.exerciseType === "SUPERSET" && l.exerciseTypeConfig) {
      let config = l.exerciseTypeConfig;
      if (typeof config === "string") {
        try { config = JSON.parse(config); } catch { }
      }
      const c = config as Record<string, unknown>;
      // O exercício pareado é referenciado por pairedExerciseTemplateId ou similar em algumas implementações,
      // mas aqui parece que estamos salvando apenas pairedExerciseId no config?
      // Verificando implementação anterior/schema: O DropSetConfigForm/SupersetConfigForm salvava { pairedExerciseId: string (id do template) }
      if (typeof c.pairedExerciseId === "string" || typeof c.pairedExerciseId === "number") {
        const pid = Number(c.pairedExerciseId);
        if (!process.env.IS_BROWSER && !Number.isNaN(pid)) {
          pairedTemplateIds.push(pid);
        }
      }
    }
  });

  const allTemplateIds = Array.from(new Set([...templateIds, ...pairedTemplateIds]));

  const templates =
    allTemplateIds.length === 0
      ? []
      : await prisma.exerciseTemplate.findMany({
        where: { id: { in: allTemplateIds } },
        select: {
          id: true,
          name: true,
          primaryMuscle: true,
          secondaryMuscles: true,
          ownerId: true,
          isPublic: true,
        },
      });

  const templatesById = new Map(templates
    .filter((template) => user.role === "ADMIN" || template.isPublic || template.ownerId === task.ownerId)
    .map((t) => [t.id, t]));

  const setCounts = new Map(links.map((link) => [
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

  const items = links.map((l) => {
    const tpl =
      typeof l.exerciseTemplateId === "number"
        ? templatesById.get(l.exerciseTemplateId) ?? null
        : null;

    // Calcular totalSets real baseado no tipo e config
    // (Mesma lógica do sets-progress/route.ts para evitar truncar dados válidos)
    const eType = l.exerciseType ?? "NORMAL";
    const realSets = setCounts.get(l.id) ?? 0;

    let config = l.exerciseTypeConfig;
    if (typeof config === "string") {
      try { config = JSON.parse(config); } catch { }
    }
    const parsedConfig = config ? (config as Record<string, unknown>) : null;

    // INJEÇÃO: Se for Superset, tentar encontrar muscle do par
    if (eType === "SUPERSET" && parsedConfig) {
      // Injetar muscle do par
      delete parsedConfig.pairedExercisePrimaryMuscle;
      if ((parsedConfig.pairedExerciseId)) {
        const pid = Number(parsedConfig.pairedExerciseId);
        const pairTpl = templatesById.get(pid);
        if (pairTpl) {
          parsedConfig.pairedExercisePrimaryMuscle = pairTpl.primaryMuscle;
        } else {
          delete parsedConfig.pairedExerciseId;
        }
      }
    }

    return {
      id: l.id,
      clientTaskId: taskId,
      exerciseTemplateId: tpl ? l.exerciseTemplateId ?? null : null,
      customName: (l.customName ?? "").trim() || tpl?.name || "Exercício",
      customDescription: l.customDescription ?? null,
      sets: l.sets,
      setsProgress: normalizeSetsProgress(
        (l as { setsProgress?: unknown }).setsProgress,
        realSets
      ),
      repsMin: l.repsMin,
      repsMax: l.repsMax,
      restSeconds: l.restSeconds ?? null,
      tempo: l.tempo ?? null,
      loadSuggestion: l.loadSuggestion ?? null,
      order: l.order,
      exerciseType: l.exerciseType ?? "NORMAL",
      exerciseTypeConfig: parsedConfig ?? null, // Retornar o objeto parseado+injetado
      supersetGroupId: l.supersetGroupId ?? null,
      supersetOrder: l.supersetOrder ?? null,
      template: tpl
        ? {
          id: tpl.id,
          name: tpl.name,
          primaryMuscle: tpl.primaryMuscle ?? null,
          description: null,
          imageUrl: null,
          videoUrl: null,
        }
        : null,
    };
  });

  if (cacheKey) await setCache(cacheKey, items);

  return ok(items, { requestId: ctx.requestId });
}

/* -------------------------------------------------------------------------- */
/* POST / PATCH / DELETE – idem, usando createRequestContext                   */
/* -------------------------------------------------------------------------- */

async function POST_impl(req: Request, context: { params: Promise<{ id: string }> }) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;
  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const ctx = createRequestContext(req);

  const { id } = await context.params;
  const taskId = parseIntParam(id, "id");

  const parsed = await parseBody(req, z
    .object({
      linkId: z.number().int().positive().optional(),
      exerciseTemplateId: z.number().int().positive().nullable().optional(),
      customName: z.string().max(200).nullable().optional(),
      customDescription: z.string().max(5000).nullable().optional(),
      sets: z.number().int().min(1).max(100).optional(),
      repsMin: z.number().int().min(0).max(1000).optional(),
      repsMax: z.number().int().min(0).max(1000).optional(),
      restSeconds: z.number().int().min(0).max(3600).optional(),
      tempo: z.string().max(100).nullable().optional(),
      loadSuggestion: z.string().max(500).nullable().optional(),
      order: z.number().int().min(0).max(10000).optional(),
      exerciseType: z.enum(["NORMAL", "DROP_SET", "SUPERSET", "PYRAMID"]).optional(),
      exerciseTypeConfig: exerciseTypeConfigSchema,
      supersetGroupId: z.string().max(100).nullable().optional(),
      supersetOrder: z.number().int().min(0).max(10000).nullable().optional(),
    }).strict(), { requestId: ctx.requestId, maxBytes: 64 * 1024 });
  if (parsed.errorResponse) return parsed.errorResponse;
  const body = parsed.data;

  const requestedTemplateIds = new Set<number>();
  if (body.exerciseTemplateId) requestedTemplateIds.add(body.exerciseTemplateId);
  const pairedExerciseId = body.exerciseTypeConfig?.pairedExerciseId;
  if (pairedExerciseId !== undefined && pairedExerciseId !== null) {
    const pairedId = Number(pairedExerciseId);
    if (!Number.isSafeInteger(pairedId) || pairedId <= 0) return badRequest("pairedExerciseId inválido");
    requestedTemplateIds.add(pairedId);
  }

  const task = await prisma.clientTask.findFirst({
    where: { id: taskId, ...(user.role === "PROVIDER" ? { ownerId: user.id } : {}) },
    select: { id: true, ownerId: true },
  });
  if (!task) return jsonError({ code: "not_found", message: "Not found", status: 404, requestId: ctx.requestId });

  if (requestedTemplateIds.size > 0 && user.role !== "ADMIN") {
    const accessibleTemplates = await prisma.exerciseTemplate.findMany({
      where: { id: { in: [...requestedTemplateIds] }, OR: [{ ownerId: user.id }, { isPublic: true }] },
      select: { id: true },
    });
    if (accessibleTemplates.length !== requestedTemplateIds.size) {
      return jsonError({ code: "not_found", message: "Template não encontrado", status: 404, requestId: ctx.requestId });
    }
  }

  const sets = body.sets ?? 3;
  const repsMin = body.repsMin ?? 8;
  const repsMax = body.repsMax ?? 12;
  const restSeconds = body.restSeconds ?? 60;

  if (body.linkId) {
    const link = await prisma.clientTaskExercise.findFirst({
      where: { id: body.linkId, clientTaskId: taskId },
      select: { id: true },
    });
    if (!link) return jsonError({ code: "not_found", message: "Not found", status: 404, requestId: ctx.requestId });
    const updated = await prisma.clientTaskExercise.update({
      where: { id: link.id },
      data: {
        exerciseTemplateId: body.exerciseTemplateId ?? undefined,
        customName: body.customName ?? undefined,
        customDescription: body.customDescription ?? undefined,
        sets,
        repsMin,
        repsMax,
        restSeconds,
        tempo: body.tempo ?? undefined,
        loadSuggestion: body.loadSuggestion ?? undefined,
        order: body.order ?? undefined,
        exerciseType: body.exerciseType ?? undefined,
        exerciseTypeConfig: (body.exerciseTypeConfig ?? undefined) as Parameters<typeof prisma.clientTaskExercise.update>[0]["data"]["exerciseTypeConfig"],
        supersetGroupId: body.supersetGroupId ?? undefined,
        supersetOrder: body.supersetOrder ?? undefined,
      },
    });

    await invalidateCache(taskId);

    return ok(updated, { requestId: ctx.requestId });
  }

  const last = await prisma.clientTaskExercise.findFirst({
    where: { clientTaskId: taskId },
    orderBy: { order: "desc" },
    select: { order: true },
  });

  const created = await prisma.clientTaskExercise.create({
    data: {
      clientTaskId: taskId,
      exerciseTemplateId: body.exerciseTemplateId ?? null,
      customName: (body.customName ?? "").trim() || "Exercício",
      customDescription: body.customDescription ?? null,
      sets,
      repsMin,
      repsMax,
      restSeconds,
      tempo: body.tempo ?? null,
      loadSuggestion: body.loadSuggestion ?? null,
      order: body.order ?? (last?.order ?? 0) + 1,
      exerciseType: body.exerciseType ?? "NORMAL",
      exerciseTypeConfig: (body.exerciseTypeConfig ?? undefined) as Parameters<typeof prisma.clientTaskExercise.create>[0]["data"]["exerciseTypeConfig"],
      supersetGroupId: body.supersetGroupId ?? null,
      supersetOrder: body.supersetOrder ?? null,
    },
  });

  await invalidateCache(taskId);

  return ok(created, { requestId: ctx.requestId });
}

async function PATCH_impl(req: Request, context: { params: Promise<{ id: string }> }) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;
  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const ctx = createRequestContext(req);
  const { id } = await context.params;
  const taskId = parseIntParam(id, "id");

  const parsed = await parseBody(req, z
    .object({
      orders: z.array(
        z.object({
          linkId: z.number().int().positive(),
          order: z.number().int().min(0).max(10000),
        }).strict()
      ).min(1).max(100),
    }).strict(), { requestId: ctx.requestId, maxBytes: 64 * 1024 });
  if (parsed.errorResponse) return parsed.errorResponse;
  const body = parsed.data;

  const task = await prisma.clientTask.findFirst({
    where: { id: taskId, ...(user.role === "PROVIDER" ? { ownerId: user.id } : {}) },
    select: { id: true },
  });
  if (!task) return jsonError({ code: "not_found", message: "Not found", status: 404, requestId: ctx.requestId });
  const links = await prisma.clientTaskExercise.findMany({
    where: { id: { in: body.orders.map(item => item.linkId) }, clientTaskId: taskId },
    select: { id: true },
  });
  if (links.length !== body.orders.length) return jsonError({ code: "not_found", message: "Not found", status: 404, requestId: ctx.requestId });

  await prisma.$transaction(
    body.orders.map((o) =>
      prisma.clientTaskExercise.update({
        where: { id: o.linkId },
        data: { order: o.order },
      })
    )
  );
  await invalidateCache(taskId);

  return ok({ ok: true }, { requestId: ctx.requestId });
}

async function DELETE_impl(req: Request, context: { params: Promise<{ id: string }> }) {
  const originError = assertSameOrigin(req);
  if (originError) return originError;
  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const ctx = createRequestContext(req);
  const { id } = await context.params;
  const taskId = parseIntParam(id, "id");

  let linkId: number | null = null;

  if (req.body) {
    const parsedBody = await parseBody(req, z.object({ linkId: z.number().int().positive() }).strict(), {
      requestId: ctx.requestId,
      maxBytes: 1024,
    });
    if (parsedBody.errorResponse) return parsedBody.errorResponse;
    linkId = parsedBody.data.linkId;
  }

  if (linkId == null) linkId = getLinkIdFromUrl(req);

  if (linkId == null) {
    return jsonError({
      code: "bad_request",
      message: "Missing linkId",
      status: 400,
      requestId: ctx.requestId,
    });
  }

  const task = await prisma.clientTask.findFirst({
    where: { id: taskId, ...(user.role === "PROVIDER" ? { ownerId: user.id } : {}) },
    select: { id: true },
  });
  if (!task) return jsonError({ code: "not_found", message: "Not found", status: 404, requestId: ctx.requestId });

  // Get taskId before deleting for cache invalidation
  const exercise = await prisma.clientTaskExercise.findUnique({
    where: { id: linkId },
    select: { clientTaskId: true },
  });
  if (!exercise || exercise.clientTaskId !== taskId) return jsonError({ code: "not_found", message: "Not found", status: 404, requestId: ctx.requestId });

  await prisma.clientTaskExercise.delete({ where: { id: linkId } });
  await invalidateCache(exercise.clientTaskId);

  return ok({ deleted: true }, { requestId: ctx.requestId });
}

/* -------------------------------------------------------------------------- */

export const GET = apiHandler(GET_impl);
export const POST = apiHandler(POST_impl);
export const PATCH = apiHandler(PATCH_impl);
export const DELETE = apiHandler(DELETE_impl);

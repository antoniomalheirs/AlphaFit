// src/app/api/client-tasks/[id]/exercises/[exerciseId]/route.ts
import type { NextRequest } from "next/server";
import { z } from "zod";
import { exerciseTypeConfigSchema } from "@/lib/exerciseTypeConfigSchema";

import { prisma } from "@/lib/prisma";
import { invalidateTaskExercisesCache as invalidateCache } from "@/lib/redis";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin, parseBody, parseIntParam } from "@/lib/api-utils";
import { ok, badRequest, notFound } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";

import {
  getClientTaskExerciseById,
  updateClientTaskExercise,
  deleteClientTaskExercise,
  type ExerciseUpdatePayload,
} from "@/features/tasks/server/clientTaskExerciseService";

// Some Next.js typed routes model params as a Promise.
type RouteContext = { params: Promise<{ id: string; exerciseId: string }> };

const updateSchema: z.ZodSchema<ExerciseUpdatePayload> = z.object({
  exerciseTemplateId: z.number().int().positive().nullable().optional(),
  customName: z.string().trim().min(1).max(160).nullable().optional(),
  customDescription: z.string().trim().max(4000).nullable().optional(),
  sets: z.number().int().min(1).max(50).optional(),
  repsMin: z.number().int().min(1).max(200).optional(),
  repsMax: z.number().int().min(1).max(200).optional(),
  restSeconds: z.number().int().min(0).max(3600).nullable().optional(),
  tempo: z.string().trim().max(50).nullable().optional(),
  loadSuggestion: z.string().trim().max(80).nullable().optional(),
  order: z.number().int().min(0).max(1000).nullable().optional(),
  // Novos campos para tipos de exercício
  exerciseType: z.enum(["NORMAL", "DROP_SET", "SUPERSET", "PYRAMID"]).nullable().optional(),
  exerciseTypeConfig: exerciseTypeConfigSchema,
  supersetGroupId: z.string().nullable().optional(),
  supersetOrder: z.number().int().min(0).nullable().optional(),
});

async function assertTaskOwnership(taskId: number, userId: string, role: string) {
  if (role === "ADMIN") return true;

  // 1. Tenta achar a task onde o usuário é o dono direto
  const task = await prisma.clientTask.findFirst({
    where: { id: taskId },
    select: {
      id: true, ownerId: true,
      client: { select: { id: true, ownerId: true } }
    },
  });

  if (!task) {
    return false;
  }

  const isTaskOwner = task.ownerId === userId;
  const isClientOwner = task.client?.ownerId === userId;

  // 2. Se o usuário é o dono da task OU dono do cliente
  if (isTaskOwner) return true;
  if (isClientOwner) return true;

  return false;
}

export const GET = apiHandler(async (_req: NextRequest, ctx: RouteContext) => {
  const { user } = await requireUser(["PROVIDER", "ADMIN"]);

  const params = await ctx.params;
  const taskId = parseIntParam(params.id, "id");
  const exId = parseIntParam(params.exerciseId, "exerciseId");
  if (!taskId || !exId) return badRequest("Invalid id");

  const owns = await assertTaskOwnership(taskId, user.id, user.role);
  if (!owns) return notFound("Not found");
  //...

  const exercise = await getClientTaskExerciseById(exId);
  // Prevent IDOR: exercise must belong to the task referenced in the URL
  if (!exercise || exercise.clientTaskId !== taskId) return notFound("Not found");

  return ok(exercise);
});

export const PUT = apiHandler(async (req: NextRequest, ctx: RouteContext) => {
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user } = await requireUser(["PROVIDER", "ADMIN"]);

  const params = await ctx.params;
  const taskId = parseIntParam(params.id, "id");
  const exId = parseIntParam(params.exerciseId, "exerciseId");

  if (!taskId || !exId) return badRequest("Invalid id");
  //...

  const owns = await assertTaskOwnership(taskId, user.id, user.role);
  if (!owns) return notFound("Not found");

  const { data, errorResponse } = await parseBody(req, updateSchema, {
    route: "/api/client-tasks/[id]/exercises/[exerciseId]",
  });
  if (errorResponse) return errorResponse;

  const updated = await updateClientTaskExercise(taskId, exId, data);
  await invalidateCache(taskId);

  return ok(updated);
});

export const DELETE = apiHandler(async (req: NextRequest, ctx: RouteContext) => {
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user } = await requireUser(["PROVIDER", "ADMIN"]);

  const params = await ctx.params;
  const taskId = parseIntParam(params.id, "id");
  const exId = parseIntParam(params.exerciseId, "exerciseId");

  if (!taskId || !exId) return badRequest("Invalid id");
  //...

  const owns = await assertTaskOwnership(taskId, user.id, user.role);
  if (!owns) return notFound("Not found");

  await deleteClientTaskExercise(taskId, exId);
  await invalidateCache(taskId);

  return ok({ deleted: true });
});

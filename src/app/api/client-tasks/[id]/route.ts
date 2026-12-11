// src/app/api/client-tasks/[id]/route.ts
import type { NextRequest } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin, parseBody } from "@/lib/api-utils";
import { ok, badRequest, notFound, jsonError } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";

import {
  updateClientTaskForOwner,
  deleteClientTaskForOwner,
} from "@/features/tasks/server/clientTaskService";

type Ctx = { params: Promise<{ id: string }> };

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  daysOfWeek: z.array(z.string().trim().min(1)).min(0).max(7).optional(),
  trainingType: z.string().trim().min(1).max(40).optional(),
});

function parseId(idStr: string) {
  const id = Number(idStr);
  return Number.isFinite(id) ? id : null;
}

export const PUT = apiHandler(async (req: NextRequest, ctx: Ctx) => {
  const rctx = createRequestContext(req);
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user } = await requireUser(["PROVIDER", "ADMIN"]);
  //...

  const rl = await checkRateLimit({
    key: buildRateLimitKey("client-tasks-mutate", req, `${user.id}:put`),
    limit: 60,
    windowMs: 5 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "CLIENT_TASK_UPDATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_TASK",
      requestId: rctx.requestId,
      ip: rctx.ip,
      userAgent: rctx.userAgent,
      metadata: { result: "RATE_LIMITED", backend: rl.backend },
    });
    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      status: 429,
      requestId: rctx.requestId,
      headers: { ...rateLimitHeaders(rl) },
    });
  }

  const params = await ctx.params;
  const id = parseId(params.id);
  if (!id) return badRequest("Invalid id");

  const { data, errorResponse } = await parseBody(req, updateTaskSchema, {
    route: "/api/client-tasks/[id]",
  });
  if (errorResponse) return errorResponse;

  // 🔐 IDOR guard: Provider deve ser dono da task OU dono do cliente
  const task = await prisma.clientTask.findFirst({
    where: {
      id: id,
      OR: [
        { ownerId: user.role === "ADMIN" ? undefined : user.id },
        { client: { ownerId: user.role === "ADMIN" ? undefined : user.id } }
      ]
    },
    select: { id: true },
  });
  if (!task) {
    await recordAuditLog({
      action: "CLIENT_TASK_UPDATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_TASK",
      targetId: id,
      requestId: rctx.requestId,
      ip: rctx.ip,
      userAgent: rctx.userAgent,
      metadata: { result: "FORBIDDEN_OR_NOT_FOUND" },
    });
    return notFound("Not found");
  }

  try {
    const updated = await updateClientTaskForOwner({
      id,
      ownerId: user.id,
      title: data.title,
      description: data.description,
      daysOfWeek: data.daysOfWeek,
      trainingType: data.trainingType,
    });
    await recordAuditLog({
      action: "CLIENT_TASK_UPDATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_TASK",
      targetId: id,
      requestId: rctx.requestId,
      ip: rctx.ip,
      userAgent: rctx.userAgent,
      metadata: { result: "OK" },
    });
    return ok(updated);
  } catch (err) {
    if (err instanceof Error && err.message === "TASK_NOT_FOUND") {
      return notFound("Not found");
    }
    throw err;
  }
});

export const DELETE = apiHandler(async (req: NextRequest, ctx: Ctx) => {
  const rctx = createRequestContext(req);
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user } = await requireUser(["PROVIDER", "ADMIN"]);

  const rl = await checkRateLimit({
    key: buildRateLimitKey("client-tasks-mutate", req, `${user.id}:delete`),
    limit: 40,
    windowMs: 5 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "CLIENT_TASK_DELETE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_TASK",
      requestId: rctx.requestId,
      ip: rctx.ip,
      userAgent: rctx.userAgent,
      metadata: { result: "RATE_LIMITED", backend: rl.backend },
    });
    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      status: 429,
      requestId: rctx.requestId,
      headers: { ...rateLimitHeaders(rl) },
    });
  }

  const params = await ctx.params;
  const id = parseId(params.id);
  if (!id) return badRequest("Invalid id");

  try {
    await deleteClientTaskForOwner({ id, ownerId: user.id });
    await recordAuditLog({
      action: "CLIENT_TASK_DELETE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_TASK",
      targetId: id,
      requestId: rctx.requestId,
      ip: rctx.ip,
      userAgent: rctx.userAgent,
      metadata: { result: "OK" },
    });
    return ok({ deleted: true });
  } catch (err) {
    if (err instanceof Error && err.message === "TASK_NOT_FOUND") {
      return notFound("Not found");
    }
    throw err;
  }
});

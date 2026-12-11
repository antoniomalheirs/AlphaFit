import type { NextRequest } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { parseBody } from "@/lib/api-utils";
import { requireUser } from "@/lib/authz";
import { ok, noContent, notFound, badRequest } from "@/lib/httpResponses";
import { recordAuditLog } from "@/lib/audit";

type RouteContext = { params: Promise<{ id: string }> };

const updateTodoSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  done: z.boolean().optional(),
});

async function getUserIdAndRole() {
  const { user } = await requireUser();
  return { userId: user.id, role: user.role };
}

async function GET_impl(_req: NextRequest, ctx: RouteContext) {
  const { userId } = await getUserIdAndRole();
  const { id } = await ctx.params;
  const todoId = Number(id);
  if (!Number.isFinite(todoId)) return badRequest("Invalid id");

  const todo = await prisma.todo.findFirst({ where: { id: todoId, userId } });
  if (!todo) return notFound("Todo not found");

  return ok(todo);
}

async function PATCH_impl(req: NextRequest, ctx: RouteContext) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const { userId, role } = await getUserIdAndRole();
  const { id } = await ctx.params;
  const todoId = Number(id);
  if (!Number.isFinite(todoId)) return badRequest("Invalid id");

  const existing = await prisma.todo.findFirst({ where: { id: todoId, userId } });
  if (!existing) return notFound("Todo not found");

  const parsed = await parseBody(req, updateTodoSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const updated = await prisma.todo.update({
    where: { id: todoId },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.done !== undefined ? { done: parsed.data.done } : {}),
    },
  });

  await recordAuditLog({
    action: "TODO_UPDATE",
    actorId: userId,
    actorRole: role,
    targetType: "TODO",
    targetId: String(todoId),
    metadata: { changes: parsed.data },
  });

  return ok(updated);
}

async function DELETE_impl(req: NextRequest, ctx: RouteContext) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const { userId, role } = await getUserIdAndRole();
  const { id } = await ctx.params;
  const todoId = Number(id);
  if (!Number.isFinite(todoId)) return badRequest("Invalid id");

  const existing = await prisma.todo.findFirst({ where: { id: todoId, userId } });
  if (!existing) return notFound("Todo not found");

  await prisma.todo.delete({ where: { id: todoId } });

  await recordAuditLog({
    action: "TODO_DELETE",
    actorId: userId,
    actorRole: role,
    targetType: "TODO",
    targetId: String(todoId),
    metadata: { title: existing.title },
  });

  return noContent();
}

export const GET = apiHandler(GET_impl);
export const PATCH = apiHandler(PATCH_impl);
export const DELETE = apiHandler(DELETE_impl);

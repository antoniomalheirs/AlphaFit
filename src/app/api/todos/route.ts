import type { NextRequest } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { parseBody } from "@/lib/api-utils";
import { requireUser } from "@/lib/authz";
import { ok, created, jsonError } from "@/lib/httpResponses";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";

const createTodoSchema = z.object({
  title: z.string().trim().min(1).max(200),
});

async function GET_impl(req: NextRequest) {
  const { user } = await requireUser();
  const searchParams = new URL(req.url).searchParams;
  const cursorParam = searchParams.get("cursor");
  const cursorId = cursorParam ? Number(cursorParam) : undefined;
  const parsedLimit = Number(searchParams.get("limit")) || 100;
  const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 100;
  if (cursorParam && (!Number.isSafeInteger(cursorId) || (cursorId ?? 0) <= 0)) {
    return jsonError({ code: "bad_request", message: "Cursor inválido.", status: 400 });
  }

  const todos = await prisma.todo.findMany({
    where: { userId: user.id },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
  });

  const hasMore = todos.length > limit;
  const items = hasMore ? todos.slice(0, limit) : todos;
  return ok({ items, nextCursor: hasMore ? String(items.at(-1)?.id) : null });
}

async function POST_impl(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const { user } = await requireUser();

  // Rate limiting: 30 todos per minute per user
  const rl = await checkRateLimit({
    key: buildRateLimitKey("todos-mutate", req, user.id),
    limit: 30,
    windowMs: 60_000,
  });

  if (!rl.ok) {
    return jsonError({
      code: "rate_limited",
      message: "Muitas criações. Aguarde um pouco.",
      status: 429,
      headers: rateLimitHeaders(rl),
    });
  }

  const parsed = await parseBody(req, createTodoSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const todo = await prisma.todo.create({
    data: {
      title: parsed.data.title,
      userId: user.id,
    },
  });

  await recordAuditLog({
    action: "TODO_CREATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "TODO",
    targetId: String(todo.id),
    metadata: { title: parsed.data.title },
  });

  return created(todo, { headers: rateLimitHeaders(rl) });
}

export const GET = apiHandler(GET_impl);
export const POST = apiHandler(POST_impl);


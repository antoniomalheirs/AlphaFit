import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { ok, created, badRequest, notFound } from "@/lib/httpResponses";
import { parseBody } from "@/lib/api-utils";
import { assertSameOrigin } from "@/lib/csrf";
import { requireUser } from "@/lib/authz";
import { parseDailyDone, taskCreateSchema } from "@/lib/schemas";
import { createRequestContext } from "@/lib/requestContext";
import { recordAuditLog } from "@/lib/audit";
import { notifyNewTask } from "@/lib/pushNotifications";

/**
 * /api/client-tasks
 * - GET: lista tarefas (provider/admin) de um client via ?clientId=
 * - POST: cria nova tarefa (provider/admin) para um client
 */

export const GET = apiHandler(async (req: Request) => {
  const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);
  const ctx = createRequestContext(req);

  const { searchParams } = new URL(req.url);
  const clientIdParam = searchParams.get("clientId");
  const pageSizeParam = Number(searchParams.get("limit")) || 100;
  const pageSize = Number.isInteger(pageSizeParam) && pageSizeParam > 0 ? Math.min(pageSizeParam, 100) : 100;
  const cursorParam = searchParams.get("cursor");
  const cursorId = cursorParam ? Number(cursorParam) : undefined;
  if (cursorParam && (!Number.isSafeInteger(cursorId) || (cursorId ?? 0) <= 0)) {
    return badRequest("Invalid cursor");
  }

  if (!clientIdParam) return badRequest("Missing clientId");

  const clientId = Number(clientIdParam);
  if (!Number.isInteger(clientId) || clientId <= 0) {
    return badRequest("Invalid clientId");
  }

  // 🔐 Anti-IDOR
  if (user.role === "CLIENT") {
    const client = await prisma.client.findFirst({
      where: { id: clientId, authUserId: user.id },
      select: { id: true },
    });
    if (!client) return notFound("Client not found");
  }

  if (user.role === "PROVIDER") {
    const client = await prisma.client.findFirst({
      where: { id: clientId, ownerId: user.id },
      select: { id: true },
    });
    if (!client) return notFound("Client not found");
  }

  const where =
    user.role === "PROVIDER"
      ? { clientId, ownerId: user.id }
      : { clientId };

  const tasks = await prisma.clientTask.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: pageSize + 1,
    ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
  });

  const hasMore = tasks.length > pageSize;
  const page = hasMore ? tasks.slice(0, pageSize) : tasks;

  const normalized = page.map((t) => ({
    ...t,
    dailyDone: parseDailyDone(t.dailyDone),
  }));

  return ok({ items: normalized, nextCursor: hasMore ? String(page.at(-1)?.id) : null }, { requestId: ctx.requestId });
});

export const POST = apiHandler(async (req: Request) => {
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const ctx = createRequestContext(req);

  const parsed = await parseBody(req, taskCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;
  const data = parsed.data;

  // 🔐 IDOR guard
  const client = await prisma.client.findFirst({
    where:
      user.role === "ADMIN"
        ? { id: data.clientId }
        : { id: data.clientId, ownerId: user.id },
    select: { id: true, ownerId: true, authUserId: true },
  });

  if (!client) return notFound("Client not found");

  const task = await prisma.clientTask.create({
    data: {
      clientId: data.clientId,
      ownerId: user.role === "ADMIN" ? client.ownerId : user.id,
      title: data.title,
      description: data.description || null,
      trainingType: data.trainingType,
      daysOfWeek: data.daysOfWeek ?? [],
    },
  });

  // 🔔 Push Notification - notifica o cliente se tiver login
  if (client.authUserId) {
    notifyNewTask(client.authUserId, data.title, task.id)
      .catch((err) => console.error("[Push] Erro ao notificar nova tarefa:", err));
  }

  // 📝 Audit log for task creation
  await recordAuditLog({
    action: "CLIENT_TASK_CREATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "CLIENT_TASK",
    targetId: task.id,
    requestId: ctx.requestId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: {
      clientId: data.clientId,
      title: data.title,
      trainingType: data.trainingType,
      result: "OK"
    },
  });

  return created(task, { requestId: ctx.requestId });
});


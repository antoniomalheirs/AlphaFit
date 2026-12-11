import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { parseBody } from "@/lib/api-utils";
import { requireUser } from "@/lib/authz";
import { ok, notFound, forbidden, jsonError } from "@/lib/httpResponses";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import {
  getFeedbackThreadWithMessages,
  createFeedbackMessage,
} from "@/features/feedback/server/feedbackService";

type RouteContext = { params: Promise<{ id: string }> };

async function assertThreadAccess(
  threadId: number,
  user: { id: string; role: string }
): Promise<Response | null> {
  if (user.role === "ADMIN") return null;

  const thread = await prisma.feedbackThread.findUnique({
    where: { id: threadId },
    select: {
      trainerId: true,
      client: { select: { authUserId: true, ownerId: true } },
    },
  });

  if (!thread) return null; // caller will handle notFound via getFeedbackThreadWithMessages

  // Provider: must be the trainer (or owner of client in older data flows)
  if (user.role === "PROVIDER") {
    if (thread.trainerId !== user.id && thread.client?.ownerId !== user.id) {
      return forbidden("Forbidden");
    }
    return null;
  }

  // Client: must be the linked auth user for that client
  if (user.role === "CLIENT") {
    if (thread.client?.authUserId !== user.id) {
      return forbidden("Forbidden");
    }
    return null;
  }

  // Default: deny
  return forbidden("Forbidden");
}


// GET: carrega a thread + mensagens
async function GET_impl(req: Request, { params }: RouteContext) {
  const { user } = await requireUser();

  const { id } = await params;
  const threadId = Number(id);
  if (!Number.isFinite(threadId) || threadId <= 0) return notFound("Thread not found");
  const accessErr = await assertThreadAccess(threadId, { id: user.id, role: user.role });
  if (accessErr) return accessErr;

  const rawCursor = new URL(req.url).searchParams.get("beforeMessageId");
  const beforeMessageId = rawCursor === null ? undefined : Number(rawCursor);
  if (beforeMessageId !== undefined && (!Number.isSafeInteger(beforeMessageId) || beforeMessageId <= 0)) {
    return notFound("Thread not found");
  }
  const thread = await getFeedbackThreadWithMessages(threadId, { beforeMessageId });
  if (!thread) return notFound("Thread not found");

  return ok(thread);
}

const messageSchema = z.object({
  content: z.string().trim().min(1).max(4000),
});

// POST: cria mensagem na thread
async function POST_impl(req: Request, { params }: RouteContext) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const ctx = createRequestContext(req);

  const { user } = await requireUser();

  // Sweep 3: rate limit message posting
  const rl = await checkRateLimit({
    key: buildRateLimitKey("feedback-message", req, user.id),
    limit: 30,
    windowMs: 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "FEEDBACK_MESSAGE_CREATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "FEEDBACK_THREAD",
      targetId: "unknown",
      requestId: ctx.requestId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { result: "RATE_LIMITED" },
    });
    return jsonError({
      code: "rate_limited",
      message: "Muitas mensagens em pouco tempo. Tente novamente.",
      requestId: ctx.requestId,
      status: 429,
      headers: { ...rateLimitHeaders(rl) },
    });
  }

  const { id } = await params;
  const threadId = Number(id);
  if (!Number.isFinite(threadId) || threadId <= 0) return notFound("Thread not found");
  const accessErr = await assertThreadAccess(threadId, { id: user.id, role: user.role });
  if (accessErr) return accessErr;

  const parsed = await parseBody(req, messageSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const isFromClient = user.role === "CLIENT";

  const message = await createFeedbackMessage({
    threadId,
    authorId: user.id,
    content: parsed.data.content,
    isFromClient,
  });

  await recordAuditLog({
    action: "FEEDBACK_MESSAGE_CREATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "FEEDBACK_THREAD",
    targetId: threadId,
    requestId: ctx.requestId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { isFromClient, length: parsed.data.content.length, result: "OK" },
  });

  return ok(message, { requestId: ctx.requestId, headers: { ...rateLimitHeaders(rl) } });

}

// DELETE: remove thread se não houver mensagens
async function DELETE_impl(req: Request, { params }: RouteContext) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const ctx = createRequestContext(req);
  const { user } = await requireUser();

  const { id } = await params;
  const threadId = Number(id);
  if (!Number.isFinite(threadId) || threadId <= 0) return notFound("Thread not found");

  const accessErr = await assertThreadAccess(threadId, { id: user.id, role: user.role });
  if (accessErr) return accessErr;

  // Verifica se a thread existe e se tem mensagens
  const thread = await prisma.feedbackThread.findUnique({
    where: { id: threadId },
    include: { _count: { select: { messages: true } } },
  });

  if (!thread) return notFound("Thread not found");

  // Só permite deletar se não houver mensagens
  if (thread._count.messages > 0) {
    return jsonError({
      code: "thread_has_messages",
      message: "Não é possível excluir uma conversa que já possui mensagens.",
      requestId: ctx.requestId,
      status: 400,
    });
  }

  // Deleta a thread
  await prisma.feedbackThread.delete({ where: { id: threadId } });

  await recordAuditLog({
    action: "FEEDBACK_THREAD_DELETE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "FEEDBACK_THREAD",
    targetId: threadId,
    requestId: ctx.requestId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { result: "OK" },
  });

  return ok({ deleted: true }, { requestId: ctx.requestId });
}

export const GET = apiHandler(GET_impl);
export const POST = apiHandler(POST_impl);
export const DELETE = apiHandler(DELETE_impl);

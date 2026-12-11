// src/app/api/feedback/thread/route.ts
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { parseBody } from "@/lib/api-utils";
import { requireUser } from "@/lib/authz";
import { forbidden, ok, jsonError } from "@/lib/httpResponses";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import { upsertFeedbackThread } from "@/features/feedback/server/feedbackService";

const bodySchema = z.object({
  clientId: z.coerce.number().int().positive(),
  trainerId: z.string().min(1).max(128),
  clientTaskId: z.coerce.number().int().positive(),
});

/**
 * POST → cria (ou encontra) uma thread de feedback para (client, task, trainer).
 * Regra:
 *  - Usuário logado precisa ser o trainer (PROVIDER/ADMIN) OU o próprio client (CLIENT).
 */
async function POST_impl(req: Request) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);


  const ctx = createRequestContext(req);

  const rl = await checkRateLimit({
    key: buildRateLimitKey("feedback-thread", req, user.id),
    limit: 30,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "FEEDBACK_THREAD_UPSERT",
      actorId: user.id,
      actorRole: user.role,
      targetType: "FEEDBACK_THREAD",
      targetId: null,
      requestId: ctx.requestId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { result: "RATE_LIMITED", backend: rl.backend },
    });
    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      status: 429,
      requestId: ctx.requestId,
      headers: { ...rateLimitHeaders(rl) },
    });
  }


  const parsed = await parseBody(req, bodySchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { clientId, trainerId, clientTaskId } = parsed.data;

  const thread = await prisma.$transaction(async (tx) => {
    const client = await tx.client.findUnique({
      where: { id: clientId },
      select: { id: true, ownerId: true, authUserId: true },
    });
    const task = await tx.clientTask.findUnique({
      where: { id: clientTaskId },
      select: { id: true, clientId: true, ownerId: true },
    });

    if (!client || !task || task.clientId !== client.id || task.ownerId !== client.ownerId || trainerId !== client.ownerId) {
      return null;
    }
    if (user.role === "PROVIDER" && user.id !== client.ownerId) return null;
    if (user.role === "CLIENT" && client.authUserId !== user.id) return null;

    return upsertFeedbackThread({ clientId, clientTaskId, trainerId, db: tx });
  }, { isolationLevel: "Serializable" });
  if (!thread) return forbidden("Forbidden");

  // Mantém compatibilidade com UI: retorna o objeto diretamente
  await recordAuditLog({
    action: "FEEDBACK_THREAD_UPSERT",
    actorId: user.id,
    actorRole: user.role,
    targetType: "FEEDBACK_THREAD",
    targetId: thread.id,
    requestId: ctx.requestId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { clientId, clientTaskId, trainerId, result: "OK" },
  });

  return ok(thread, { requestId: ctx.requestId });
}

export const POST = apiHandler(POST_impl);

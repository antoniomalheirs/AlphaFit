import { prisma } from "@/lib/prisma";
import { parseBody } from "@/lib/api-utils";
import { assessmentCreateSchema } from "@/lib/schemas";
import {
  updateClientAssessment,
  deleteClientAssessment,
} from "@/features/assessments/server/assessmentService";
import { assertSameOrigin } from "@/lib/csrf";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import { ok, forbidden, notFound, noContent, jsonError } from "@/lib/httpResponses";

type RouteContext = {
  params: Promise<{ id: string; assessmentId: string }>;
};

// PUT: atualizar avaliação
async function PUT_impl(req: Request, context: RouteContext) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const ctx = createRequestContext(req);

  const parsed = await parseBody(req, assessmentCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const { id, assessmentId: assessmentIdStr } = await context.params;

  const clientId = Number(id);
  const assessmentId = Number(assessmentIdStr);

  if (!Number.isFinite(clientId) || clientId <= 0) return notFound("Client not found");
  if (!Number.isFinite(assessmentId) || assessmentId <= 0) return notFound("Assessment not found");

  const client = await prisma.client.findFirst({
    where:
      user.role === "ADMIN"
        ? { id: clientId }
        : { id: clientId, ownerId: user.id },
    select: { id: true },
  });

  if (!client) return forbidden("Permissão negada");

  // Sweep 3: rate limit assessment updates
  const rl = await checkRateLimit({
    key: buildRateLimitKey("assessments-mutate", req, user.id),
    limit: 30,
    windowMs: 60_000,
  });

  if (!rl.ok) {
    await recordAuditLog({
      action: "CLIENT_ASSESSMENT_UPDATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_ASSESSMENT",
      targetId: assessmentId,
      requestId: ctx.requestId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { clientId, result: "RATE_LIMITED" },
    });

    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      requestId: ctx.requestId,
      status: 429,
      headers: { ...rateLimitHeaders(rl)},
    });
  }

  const updated = await updateClientAssessment(clientId, assessmentId, parsed.data);

  await recordAuditLog({
    action: "CLIENT_ASSESSMENT_UPDATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "CLIENT_ASSESSMENT",
    targetId: updated.id,
    requestId: ctx.requestId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { clientId, result: "OK" },
  });

  return ok(
    { item: updated },
    { requestId: ctx.requestId, headers: { ...rateLimitHeaders(rl)} },
  );
}

// DELETE: apagar avaliação
async function DELETE_impl(req: Request, context: RouteContext) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const ctx = createRequestContext(req);

  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const { id, assessmentId: assessmentIdStr } = await context.params;

  const clientId = Number(id);
  const assessmentId = Number(assessmentIdStr);

  if (!Number.isFinite(clientId) || clientId <= 0) return notFound("Client not found");
  if (!Number.isFinite(assessmentId) || assessmentId <= 0) return notFound("Assessment not found");

  const client = await prisma.client.findFirst({
    where:
      user.role === "ADMIN"
        ? { id: clientId }
        : { id: clientId, ownerId: user.id },
    select: { id: true },
  });

  if (!client) return forbidden("Permissão negada");

  // Sweep 3: rate limit assessment deletes
  const rl = await checkRateLimit({
    key: buildRateLimitKey("assessments-mutate", req, user.id),
    limit: 20,
    windowMs: 60_000,
  });

  if (!rl.ok) {
    await recordAuditLog({
      action: "CLIENT_ASSESSMENT_DELETE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT_ASSESSMENT",
      targetId: assessmentId,
      requestId: ctx.requestId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { clientId, result: "RATE_LIMITED" },
    });

    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      requestId: ctx.requestId,
      status: 429,
      headers: { ...rateLimitHeaders(rl)},
    });
  }

  await deleteClientAssessment(clientId, assessmentId);

  await recordAuditLog({
    action: "CLIENT_ASSESSMENT_DELETE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "CLIENT_ASSESSMENT",
    targetId: assessmentId,
    requestId: ctx.requestId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { clientId, result: "OK" },
  });

  return noContent({ headers: { ...rateLimitHeaders(rl)} });
}

export const PUT = apiHandler(PUT_impl);
export const DELETE = apiHandler(DELETE_impl);

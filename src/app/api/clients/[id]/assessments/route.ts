import { prisma } from "@/lib/prisma";
import { parseBody } from "@/lib/api-utils";
import { assessmentCreateSchema } from "@/lib/schemas";
import { assertSameOrigin } from "@/lib/csrf";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import { ok, created, forbidden, notFound, jsonError, badRequest } from "@/lib/httpResponses";

const MAX_ASSESSMENT_SKIP = 1_000_000;

type RouteContext = {
  params: Promise<{ id: string }>;
};

// GET: listar avaliações do cliente (retorna ARRAY puro)
// - ADMIN: qualquer cliente
// - PROVIDER: apenas seus clientes
// - CLIENT: apenas o próprio registro
async function GET_impl(req: Request, context: RouteContext) {
  const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);
  const ctx = createRequestContext(req);

  const { id } = await context.params;
  const clientId = Number(id);

  if (!Number.isFinite(clientId) || clientId <= 0) return notFound("Client not found");

  const client = await prisma.client.findFirst({
    where:
      user.role === "ADMIN"
        ? { id: clientId }
        : user.role === "PROVIDER"
          ? { id: clientId, ownerId: user.id }
          : { id: clientId, authUserId: user.id },
    select: { id: true },
  });

  if (!client) {
    // Anti-IDOR: responde 404 para não vazar existência
    return jsonError({
      code: "not_found",
      message: "Client not found",
      status: 404,
      requestId: ctx.requestId,
    });
  }

  const params = new URL(req.url).searchParams;
  const requestedLimit = Number(params.get("limit") ?? 100);
  const requestedSkip = Number(params.get("skip") ?? 0);
  const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0 ? Math.min(requestedLimit, 100) : 100;
  if (!Number.isSafeInteger(requestedSkip) || requestedSkip < 0 || requestedSkip > MAX_ASSESSMENT_SKIP) {
    return badRequest(`skip deve estar entre 0 e ${MAX_ASSESSMENT_SKIP}`);
  }
  const skip = requestedSkip;

  const items = await prisma.clientAssessment.findMany({
    where: { clientId },
    orderBy: [{ assessmentDate: "desc" }, { id: "desc" }],
    take: limit,
    skip,
  });

  // compat opcional (front antigo)
  const payload = items.map((a) => ({
    ...a,
    bodyFatPercent: a.bodyFatPct,
  }));

  return ok(payload, { requestId: ctx.requestId });
}

// POST: criar avaliação
async function POST_impl(req: Request, context: RouteContext) {
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const ctx = createRequestContext(req);

  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const { id } = await context.params;
  const clientId = Number(id);

  if (!Number.isFinite(clientId) || clientId <= 0) return notFound("Client not found");

  const client = await prisma.client.findFirst({
    where:
      user.role === "ADMIN"
        ? { id: clientId }
        : { id: clientId, ownerId: user.id },
    select: { id: true },
  });

  if (!client) return forbidden("Permissão negada");

  // Sweep 3: rate limit assessment creation (anti-spam)
  const rl = await checkRateLimit({
    key: buildRateLimitKey("assessments-mutate", req, user.id),
    limit: 20,
    windowMs: 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "CLIENT_ASSESSMENT_CREATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT",
      targetId: clientId,
      requestId: ctx.requestId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { result: "RATE_LIMITED" },
    });
    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      requestId: ctx.requestId,
      status: 429,
      headers: { ...rateLimitHeaders(rl) },
    });
  }

  const parsed = await parseBody(req, assessmentCreateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const data = parsed.data;

  // Se o front não envia BMI, calculamos aqui (peso/altura obrigatórios)
  const computedBmi = (() => {
    const w = typeof data.weightKg === "number" ? data.weightKg : null;
    const h = typeof data.heightCm === "number" ? data.heightCm : null;
    if (!w || !h || h <= 0) return null;
    const m = h / 100;
    const bmi = w / (m * m);
    return Number.isFinite(bmi) ? Number(bmi.toFixed(1)) : null;
  })();

  const assessment = await prisma.clientAssessment.create({
    data: {
      clientId,
      providerId: user.id,
      assessmentDate: data.assessmentDate,
      weightKg: data.weightKg,
      heightCm: data.heightCm,
      bodyFatPct: data.bodyFatPct,
      bmi: data.bmi ?? computedBmi,
      notes: data.notes,
      chestCm: data.chestCm,
      waistCm: data.waistCm,
      hipCm: data.hipCm,
      thighCm: data.thighCm,
      armCm: data.armCm,
    },
  });

  await recordAuditLog({
    action: "CLIENT_ASSESSMENT_CREATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "CLIENT_ASSESSMENT",
    targetId: assessment.id,
    requestId: ctx.requestId,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    metadata: { clientId, result: "OK" },
  });

  return created(
    { item: { ...assessment, bodyFatPercent: assessment.bodyFatPct } },
    { requestId: ctx.requestId, headers: { ...rateLimitHeaders(rl) } },
  );
}

export const GET = apiHandler(GET_impl);
export const POST = apiHandler(POST_impl);

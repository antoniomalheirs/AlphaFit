import { prisma, CACHE_STRATEGIES } from "@/lib/prisma";
import { parseBody } from "@/lib/api-utils";
import { exerciseTemplateSchema } from "@/lib/schemas";
import { assertSameOrigin } from "@/lib/csrf";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { badRequest, ok, created, jsonError } from "@/lib/httpResponses";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import { parseOffsetPagination } from "@/lib/offsetPagination";

// GET: listar meus templates + públicos (com Accelerate cache)
async function GET_impl(req: Request) {
  const { user } = await requireUser(["ADMIN", "PROVIDER"]);
  const searchParams = new URL(req.url).searchParams;
  const query = searchParams.get("q")?.trim().slice(0, 100) ?? "";
  const pagination = parseOffsetPagination(searchParams, 100);
  if (!pagination) return badRequest("limit deve ser de 1 a 100 e skip deve estar entre 0 e 10000");
  const { limit, skip } = pagination;
  const compact = searchParams.get("compact") === "true";

  // CACHE: 60s TTL + 30s SWR para templates de exercício
  const items = await prisma.exerciseTemplate.findMany({
    where: {
      AND: [
        ...(user.role === "ADMIN" ? [] : [{ OR: [{ ownerId: user.id }, { isPublic: true }] }]),
        ...(query ? [{ OR: [
          { name: { contains: query, mode: "insensitive" } },
          { description: { contains: query, mode: "insensitive" } },
          { tips: { contains: query, mode: "insensitive" } },
        ] }] : []),
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
    skip,
    select: compact
      ? {
          id: true,
          name: true,
          exerciseType: true,
          exerciseTypeConfig: true,
        }
      : {
          id: true,
          name: true,
          description: true,
          videoUrl: true,
          imageUrl: true,
          tips: true,
          primaryMuscle: true,
          secondaryMuscles: true,
          exerciseType: true,
          exerciseTypeConfig: true,
          isPublic: true,
          ownerId: true,
          createdAt: true,
          updatedAt: true,
        },
    cacheStrategy: CACHE_STRATEGIES.PUBLIC_DATA, // 60s TTL, 30s SWR
  } as Parameters<typeof prisma.exerciseTemplate.findMany>[0]);

  return ok(items);
}

// POST: criar template
async function POST_impl(req: Request) {
  const rctx = createRequestContext(req);
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const { user } = await requireUser(["ADMIN", "PROVIDER"]);

  const rl = await checkRateLimit({
    key: buildRateLimitKey("exercise-templates-mutate", req, `${user.id}:create`),
    limit: 80,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "EXERCISE_TEMPLATE_CREATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "EXERCISE_TEMPLATE",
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

  const parsed = await parseBody(req, exerciseTemplateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const data = parsed.data;

  /* SAFEGUARD: Wrap in try/catch to log DB errors */
  let item;
  try {
    item = await prisma.exerciseTemplate.create({
      data: {
        ownerId: user.id,
        name: data.name,
        primaryMuscle: data.primaryMuscle,
        secondaryMuscles: data.secondaryMuscles?.join(",") ?? null,
        description: data.description,
        videoUrl: data.videoUrl,
        imageUrl: data.imageUrl,
        tips: data.tips,
        exerciseType: data.exerciseType ?? "NORMAL",
        exerciseTypeConfig: (data.exerciseTypeConfig as Parameters<typeof prisma.exerciseTemplate.create>[0]["data"]["exerciseTypeConfig"]) ?? undefined,
        // Enforce logic: Only ADMINs can create public exercises
        isPublic: user.role === "ADMIN" ? (data.isPublic ?? false) : false,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[POST_exercise-templates] DB Error:", message);
    return jsonError({
      code: "db_error",
      message: "Erro ao criar exercício no banco de dados.",
      status: 500,
      requestId: rctx.requestId,
    });
  }

  await recordAuditLog({
    action: "EXERCISE_TEMPLATE_CREATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "EXERCISE_TEMPLATE",
    targetId: item.id,
    requestId: rctx.requestId,
    ip: rctx.ip,
    userAgent: rctx.userAgent,
    metadata: { result: "OK" },
  });

  return created({ item }, { requestId: rctx.requestId, headers: { ...rateLimitHeaders(rl) } });
}

export const GET = apiHandler(GET_impl);
export const POST = apiHandler(POST_impl);

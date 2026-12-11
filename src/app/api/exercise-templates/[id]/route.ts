import { prisma } from "@/lib/prisma";
import { parseBody } from "@/lib/api-utils";
import { exerciseTemplateSchema } from "@/lib/schemas";
import { assertSameOrigin } from "@/lib/csrf";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok, noContent, forbidden, notFound, jsonError } from "@/lib/httpResponses";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import { deleteUploadThingFiles } from "@/lib/uploadthingServer";

type RouteContext = { params: Promise<{ id: string }> };

// PUT: atualizar template
async function PUT_impl(req: Request, context: RouteContext) {
  const rctx = createRequestContext(req);
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const { user } = await requireUser(["ADMIN", "PROVIDER"]);

  const rl = await checkRateLimit({
    key: buildRateLimitKey("exercise-templates-mutate", req, `${user.id}:update`),
    limit: 120,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "EXERCISE_TEMPLATE_UPDATE",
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
  const { id } = await context.params;
  const templateId = Number(id);

  if (!Number.isFinite(templateId) || templateId <= 0) return notFound("Template not found");

  const existing = await prisma.exerciseTemplate.findUnique({
    where: { id: templateId },
    select: { id: true, ownerId: true, imageUrl: true, videoUrl: true },
  });

  if (!existing) return notFound("Template not found");
  if (user.role !== "ADMIN" && existing.ownerId !== user.id) return forbidden("Permissão negada");

  const parsed = await parseBody(req, exerciseTemplateSchema.partial());
  if (parsed.errorResponse) return parsed.errorResponse;

  const data = parsed.data;

  const mediaToDelete: Array<string | null | undefined> = [];
  if (data.imageUrl !== undefined && data.imageUrl !== existing.imageUrl) {
    mediaToDelete.push(existing.imageUrl);
  }
  if (data.videoUrl !== undefined && data.videoUrl !== existing.videoUrl) {
    mediaToDelete.push(existing.videoUrl);
  }

  try {
    const cleanup = await deleteUploadThingFiles(mediaToDelete);
    if (!cleanup.success) {
      return jsonError({
        code: "uploadthing_delete_failed",
        message: "Não foi possível remover a mídia antiga. O exercício foi mantido.",
        status: 502,
        requestId: rctx.requestId,
      });
    }
  } catch {
    return jsonError({
      code: "uploadthing_delete_failed",
      message: "Não foi possível remover a mídia antiga. O exercício foi mantido.",
      status: 502,
      requestId: rctx.requestId,
    });
  }

  /* SAFEGUARD: Wrap in try/catch to log DB errors */
  let item;
  try {
    // Monta o objeto de update condicionalmente para evitar erros com undefined em campos enum
    const updateData: Record<string, unknown> = {
      name: data.name,
      primaryMuscle: data.primaryMuscle,
      secondaryMuscles: data.secondaryMuscles === undefined
        ? undefined
        : (data.secondaryMuscles === null ? null : data.secondaryMuscles.join(",")),
      description: data.description,
      videoUrl: data.videoUrl,
      imageUrl: data.imageUrl,
      tips: data.tips,
      isPublic: data.isPublic,
    };

    // Inclui exerciseType apenas se definido (evita Prisma rejeitar undefined em enum)
    if (data.exerciseType !== undefined) {
      updateData.exerciseType = data.exerciseType;
    }

    // Inclui exerciseTypeConfig apenas se definido
    if (data.exerciseTypeConfig !== undefined) {
      updateData.exerciseTypeConfig = data.exerciseTypeConfig;
    }

    item = await prisma.exerciseTemplate.update({
      where: { id: templateId },
      data: updateData as Parameters<typeof prisma.exerciseTemplate.update>[0]["data"],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const stack = err instanceof Error ? err.stack : undefined;
    console.error("[PUT_exercise-templates] DB Error:", message, stack, "Data:", JSON.stringify(data));
    return jsonError({
      code: "db_error",
      message: `Erro ao atualizar exercício: ${message}`,
      status: 500,
      requestId: rctx.requestId,
    });
  }

  await recordAuditLog({
    action: "EXERCISE_TEMPLATE_UPDATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "EXERCISE_TEMPLATE",
    targetId: templateId,
    requestId: rctx.requestId,
    ip: rctx.ip,
    userAgent: rctx.userAgent,
    metadata: { result: "OK" },
  });

  return ok({ item }, { requestId: rctx.requestId, headers: { ...rateLimitHeaders(rl) } });
}

// DELETE: excluir template
async function DELETE_impl(req: Request, context: RouteContext) {
  const rctx = createRequestContext(req);
  const originErr = assertSameOrigin(req);
  if (originErr) return originErr;

  const { user } = await requireUser(["ADMIN", "PROVIDER"]);

  const rl = await checkRateLimit({
    key: buildRateLimitKey("exercise-templates-mutate", req, `${user.id}:delete`),
    limit: 80,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "EXERCISE_TEMPLATE_DELETE",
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
  const { id } = await context.params;
  const templateId = Number(id);

  if (!Number.isFinite(templateId) || templateId <= 0) return notFound("Template not found");

  const existing = await prisma.exerciseTemplate.findUnique({
    where: { id: templateId },
    select: { id: true, ownerId: true, imageUrl: true, videoUrl: true },
  });

  if (!existing) return notFound("Template not found");
  if (user.role !== "ADMIN" && existing.ownerId !== user.id) return forbidden("Permissão negada");

  try {
    const cleanup = await deleteUploadThingFiles([existing.imageUrl, existing.videoUrl]);
    if (!cleanup.success) {
      return jsonError({
        code: "uploadthing_delete_failed",
        message: "Não foi possível remover as mídias. O exercício foi mantido.",
        status: 502,
        requestId: rctx.requestId,
      });
    }
  } catch {
    return jsonError({
      code: "uploadthing_delete_failed",
      message: "Não foi possível remover as mídias. O exercício foi mantido.",
      status: 502,
      requestId: rctx.requestId,
    });
  }

  await prisma.exerciseTemplate.delete({ where: { id: templateId } });

  await recordAuditLog({
    action: "EXERCISE_TEMPLATE_DELETE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "EXERCISE_TEMPLATE",
    targetId: templateId,
    requestId: rctx.requestId,
    ip: rctx.ip,
    userAgent: rctx.userAgent,
    metadata: { result: "OK" },
  });

  return noContent({ headers: { ...rateLimitHeaders(rl) } });
}

export const PUT = apiHandler(PUT_impl);
export const DELETE = apiHandler(DELETE_impl);

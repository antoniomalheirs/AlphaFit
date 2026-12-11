import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { ok, badRequest, notFound, jsonError } from "@/lib/httpResponses";
import { parseBody } from "@/lib/api-utils";
import { assertSameOrigin } from "@/lib/csrf";
import { requireDbUser, requireProviderOrAdmin } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import { clientUpdateSchema } from "@/lib/schemas";
import { updateClientWithLoginSync, deleteClientAndAuthUser } from "@/features/clients/server/clientService";

type RouteParams = { id: string };

/**
 * /api/clients/[id]
 * - GET: provider/admin lê um client específico (somente se for dono)
 * - PUT/PATCH: atualiza um client (somente se for dono) + sync do login
 * - DELETE: apaga client + (opcional) auth user vinculado
 */
export const GET = apiHandler(async (_req: Request, ctx: { params: Promise<RouteParams> }) => {
  const authed = await requireDbUser();
  const user = authed.user;
  requireProviderOrAdmin(user);

  const { id } = await ctx.params;
  if (!id) return badRequest("Missing id");

  const clientId = Number(id);
  if (!Number.isInteger(clientId)) return badRequest("Invalid client id");

  const client = await prisma.client.findFirst({
    where: { id: clientId, ownerId: user.id },
    // In our Prisma schema, Client links to the login User via `authUser` (field `authUserId`).
    include: { authUser: { select: { id: true, email: true } } },
  });

  if (!client) return notFound("Client not found");
  return ok(client);
});

export const PUT = apiHandler(async (req: Request, ctx: { params: Promise<RouteParams> }) => {
  const rctx = createRequestContext(req);
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;
  const authed = await requireDbUser();
  const user = authed.user;
  requireProviderOrAdmin(user);

  const rl = await checkRateLimit({
    key: buildRateLimitKey("clients-mutate", req, `${user.id}:update`),
    limit: 60,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "CLIENT_UPDATE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT",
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
      headers: { ...rateLimitHeaders(rl)},
    });
  }

  const { id } = await ctx.params;
  if (!id) return badRequest("Missing id");

  const clientId = Number(id);
  if (!Number.isInteger(clientId)) return badRequest("Invalid client id");

  // Ownership check (prevents IDOR)
  const existing = await prisma.client.findFirst({
    where: { id: clientId, ownerId: user.id },
    select: { id: true },
  });
  if (!existing) return notFound("Client not found");

  const parsed = await parseBody(req, clientUpdateSchema);
  if (parsed.errorResponse) return parsed.errorResponse;
  const data = parsed.data;

  const updated = await updateClientWithLoginSync({
    id: clientId,
    name: data.name,
    email: data.email,
    phone: data.phone,
    notes: data.notes,
    active: typeof data.active === "boolean" ? data.active : undefined,
  });
  await recordAuditLog({
    action: "CLIENT_UPDATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "CLIENT",
    targetId: clientId,
    requestId: rctx.requestId,
    ip: rctx.ip,
    userAgent: rctx.userAgent,
    metadata: { result: "OK" },
  });
  return ok(updated, { requestId: rctx.requestId, headers: { ...rateLimitHeaders(rl)} });
});

export const PATCH = PUT;

export const DELETE = apiHandler(async (req: Request, ctx: { params: Promise<RouteParams> }) => {
  const rctx = createRequestContext(req);
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;
  const authed = await requireDbUser();
  const user = authed.user;
  requireProviderOrAdmin(user);

  const rl = await checkRateLimit({
    key: buildRateLimitKey("clients-mutate", req, `${user.id}:delete`),
    limit: 25,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "CLIENT_DELETE",
      actorId: user.id,
      actorRole: user.role,
      targetType: "CLIENT",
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
      headers: { ...rateLimitHeaders(rl)},
    });
  }

  const { id } = await ctx.params;
  if (!id) return badRequest("Missing id");

  const clientId = Number(id);
  if (!Number.isInteger(clientId)) return badRequest("Invalid client id");

  // Ownership check (prevents IDOR)
  const existing = await prisma.client.findFirst({
    where: { id: clientId, ownerId: user.id },
    select: { id: true },
  });
  if (!existing) return notFound("Client not found");

  await deleteClientAndAuthUser(clientId);
  await recordAuditLog({
    action: "CLIENT_DELETE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "CLIENT",
    targetId: clientId,
    requestId: rctx.requestId,
    ip: rctx.ip,
    userAgent: rctx.userAgent,
    metadata: { result: "OK" },
  });

  return ok({ ok: true }, { requestId: rctx.requestId, headers: { ...rateLimitHeaders(rl)} });
});

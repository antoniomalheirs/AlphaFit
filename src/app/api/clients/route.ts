// src/app/api/clients/route.ts
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { parseBody } from "@/lib/api-utils";
import { badRequest, ok, created, jsonError } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { clientCreateSchema } from "@/lib/schemas";
import { createRequestContext } from "@/lib/requestContext";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import { parseOffsetPagination } from "@/lib/offsetPagination";

import {
  listClientsWithStatsForOwner,
  createClientWithOptionalLogin,
} from "@/features/clients/server/clientService";

// GET: listar clientes (provider/admin)
export const GET = apiHandler(async (req: Request) => {
  const { user } = await requireUser(["PROVIDER", "ADMIN"]);

  const url = new URL(req.url);
  const pagination = parseOffsetPagination(url.searchParams, 50);
  if (!pagination) return badRequest("limit deve ser de 1 a 100 e skip deve estar entre 0 e 10000");
  const { limit, skip } = pagination;
  // OTIMIZAÇÃO: withTaskStats=false por padrão para listagem simples
  // Use ?withStats=true se precisar das estatísticas de tarefas
  const withStats = url.searchParams.get("withStats") === "true";
  const withSetStats = url.searchParams.get("statsMode") !== "counts";

  const clients = await listClientsWithStatsForOwner({
    ownerId: user.id,
    q: url.searchParams.get("q"),
    limit,
    skip,
    activeOnly: url.searchParams.get("activeOnly") === "true",
    withTaskStats: withStats,
    withSetStats,
  });

  return ok(clients);
});

// POST: criar cliente (provider/admin)
export const POST = apiHandler(async (req: Request) => {
  const rctx = createRequestContext(req);
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user } = await requireUser(["PROVIDER", "ADMIN"]);

  const rl = await checkRateLimit({
    key: buildRateLimitKey("clients-mutate", req, `${user.id}:create`),
    limit: 30,
    windowMs: 10 * 60_000,
  });
  if (!rl.ok) {
    await recordAuditLog({
      action: "CLIENT_CREATE",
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
      headers: { ...rateLimitHeaders(rl) },
    });
  }

  const { data, errorResponse } = await parseBody(req, clientCreateSchema, {
    route: "/api/clients",
  });
  if (errorResponse) return errorResponse;

  const createdClient = await createClientWithOptionalLogin({
    ownerId: user.id,
    ...data,
  });

  await recordAuditLog({
    action: "CLIENT_CREATE",
    actorId: user.id,
    actorRole: user.role,
    targetType: "CLIENT",
    targetId: createdClient.id,
    requestId: rctx.requestId,
    ip: rctx.ip,
    userAgent: rctx.userAgent,
    metadata: { result: "OK" },
  });

  return created(createdClient, {
    requestId: rctx.requestId,
    headers: { ...rateLimitHeaders(rl) },
  });
});

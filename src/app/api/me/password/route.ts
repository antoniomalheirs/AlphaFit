// src/app/api/me/password/route.ts
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import bcrypt from "bcrypt";
import { hashPassword } from "@/lib/password";

import { validatePassword } from "@/lib/passwordPolicy";
import { assertSameOrigin } from "@/lib/csrf";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { startApiSpan } from "@/lib/telemetry";
import { recordAuditLog } from "@/lib/audit";
import { createRequestContext } from "@/lib/requestContext";
import { jsonError, noContent } from "@/lib/httpResponses";
import { parseBody } from "@/lib/api-utils";
import { apiHandler } from "@/lib/api-handler";
import { z } from "zod";

const payloadSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  // bcrypt input should be capped; 72 is a common safe max.
  newPassword: z.string().min(8).max(72),
});

async function POST_impl(req: Request) {
  const { requestId, ip, userAgent } = createRequestContext(req);
  const span = startApiSpan("api.me.password", {
    route: "api/me/password",
    requestId,
    ip,
    userAgent,
  });

  const csrfError = assertSameOrigin(req);
  if (csrfError) {
    span.end("error", { reason: "csrf" });
    return csrfError;
  }

  const rateLimit = await checkRateLimit({
    key: buildRateLimitKey("password-update", req, "me_password"),
    limit: 12,
    windowMs: 15 * 60_000,
  });

  if (!rateLimit.ok) {
    span.end("error", { reason: "rate_limited", bucket: rateLimit.backend });
    return jsonError({
      code: "RATE_LIMIT",
      message: "Muitas tentativas. Aguarde e tente novamente.",
      requestId,
      status: 429,
      headers: rateLimitHeaders(rateLimit),
    });
  }

  const { user } = await requireUser();

  const parsed = await parseBody(req, payloadSchema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { currentPassword, newPassword } = parsed.data;

  const policy = validatePassword(newPassword);
  if (!policy.ok) {
    const reasonText = policy.reasons?.length
      ? ` (${policy.reasons.join(", ")})`
      : "";
    return jsonError({
      code: "WEAK_PASSWORD",
      message: (policy.message ?? "Senha fraca.") + reasonText,
      requestId,
      status: 400,
      headers: { ...rateLimitHeaders(rateLimit) },
    });
  }

  const me = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, passwordHash: true, role: true },
  });
  if (!me) {
    return jsonError({
      code: "UNAUTHORIZED",
      message: "Unauthorized",
      requestId,
      status: 401,
      headers: { ...rateLimitHeaders(rateLimit) },
    });
  }

  const okPass = await bcrypt.compare(currentPassword, me.passwordHash);
  if (!okPass) {
    return jsonError({
      code: "INVALID_PASSWORD",
      message: "Senha atual inválida.",
      requestId,
      status: 400,
      headers: { ...rateLimitHeaders(rateLimit) },
    });
  }

  const nextHash = await hashPassword(newPassword);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: me.id },
      data: { passwordHash: nextHash },
    });
    await tx.userSession.updateMany({
      where: { userId: me.id, isRevoked: false },
      data: { isRevoked: true },
    });
  });

  await recordAuditLog({
    action: "USER_PASSWORD_CHANGE",
    actorId: me.id,
    actorRole: me.role,
    targetType: "User",
    targetId: me.id,
    requestId,
    ip,
    userAgent,
  });

  span.end("ok", { userId: me.id });

  return noContent({
    requestId,
    headers: { ...rateLimitHeaders(rateLimit) },
  });
}

export const POST = apiHandler(POST_impl);

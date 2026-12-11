import type { NextRequest } from "next/server";
import { z } from "zod";
import { createHash } from "crypto";

import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { parseBody } from "@/lib/api-utils";
import { noContent, ok, jsonError } from "@/lib/httpResponses";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { createRequestContext } from "@/lib/requestContext";
import { logAudit } from "@/lib/audit";
import { logError } from "@/lib/logger";
import { hashPassword } from "@/lib/password";
import { validatePasswordStrength, PASSWORD_POLICY_HINT } from "@/lib/passwordPolicy";

const schema = z.object({
  token: z.string().min(1).max(512),
  newPassword: z.string().min(8).max(72),
});

// POST /api/auth/password/reset
// - Accepts raw token, hashes it (sha256) and matches against PasswordResetToken.tokenHash (unique).
async function POST_impl(req: NextRequest) {
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;
  const ctx = createRequestContext(req);

  const parsed = await parseBody(req, schema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { token, newPassword } = parsed.data;

  const passwordCheck = validatePasswordStrength(newPassword);
  if (!passwordCheck.valid) {
    return jsonError({
      code: "weak_password",
      message: "Senha não atende à política de segurança.",
      requestId: ctx.requestId,
      status: 400,
      details: { reasons: passwordCheck.reasons, hint: PASSWORD_POLICY_HINT },
    });
  }

  const tokenHash = createHash("sha256").update(token).digest("hex");


  // Rate limit (anti-bruteforce de token)
  const rl = await checkRateLimit({
    key: buildRateLimitKey("password-reset", req, tokenHash.slice(0, 12)),
    limit: 10,
    windowMs: 15 * 60_000,
  });
  if (!rl.ok) {
    await logAudit({
      action: "AUTH_PASSWORD_RESET",
      actorId: null,
      targetType: "USER",
      targetId: null,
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


  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record || record.expiresAt < new Date()) {
    await logAudit({
      action: "AUTH_PASSWORD_RESET",
      actorId: null,
      targetType: "USER",
      targetId: null,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { result: "INVALID_OR_EXPIRED" },
    });
    // Fixed response to avoid account/token enumeration
    return ok({ ok: true });
  }

  try {
    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.userSession.updateMany({
        where: { userId: record.userId, isRevoked: false },
        data: { isRevoked: true },
      }),
      prisma.passwordResetToken.delete({ where: { tokenHash } }),
    ]);

    await logAudit({
      action: "AUTH_PASSWORD_RESET",
      actorId: record.userId,
      targetType: "USER",
      targetId: record.userId,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { result: "OK" },
    });

    return noContent();
  } catch (err: unknown) {
    logError("password_reset_failed", { err });
    await logAudit({
      action: "AUTH_PASSWORD_RESET",
      actorId: record?.userId ?? null,
      targetType: "USER",
      targetId: record?.userId ?? null,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { result: "ERROR" },
    });
    throw err;
  }
}

export const POST = apiHandler(POST_impl);

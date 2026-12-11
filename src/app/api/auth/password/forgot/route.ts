import type { NextRequest } from "next/server";
import { z } from "zod";
import { createHash, randomBytes } from "crypto";

import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { parseBody } from "@/lib/api-utils";
import { ok, jsonError } from "@/lib/httpResponses";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { createRequestContext } from "@/lib/requestContext";
import { logAudit } from "@/lib/audit";
import { logError } from "@/lib/logger";
import { sendMail } from "@/lib/mailer";
import { getBaseUrl } from "@/lib/runtimeConfig";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});

async function POST_impl(req: NextRequest) {
  // CSRF protection for cookie-authenticated requests
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;
  const ctx = createRequestContext(req);

  const parsed = await parseBody(req, schema);
  if (parsed.errorResponse) return parsed.errorResponse;

  const { email } = parsed.data;


  // Independent buckets prevent IP rotation from bypassing the account cap.
  const emailKey = createHash("sha256").update(email).digest("hex").slice(0, 24);
  const [ipLimit, emailLimit] = await Promise.all([
    checkRateLimit({
      key: buildRateLimitKey("forgot", req),
      limit: 30,
      windowMs: 15 * 60_000,
    }),
    checkRateLimit({
      key: `forgot:email:${emailKey}`,
      limit: 6,
      windowMs: 15 * 60_000,
    }),
  ]);
  const blockedLimit = !ipLimit.ok ? ipLimit : !emailLimit.ok ? emailLimit : null;
  if (blockedLimit) {
    await logAudit({
      action: "AUTH_PASSWORD_FORGOT",
      actorId: null,
      targetType: "USER",
      targetId: null,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: {
        email,
        result: "RATE_LIMITED",
        bucket: !ipLimit.ok ? "ip" : "email",
        backend: blockedLimit.backend,
      },
    });
    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      status: 429,
      requestId: ctx.requestId,
      headers: { ...rateLimitHeaders(blockedLimit) },
    });
  }


  // Always return 200 to avoid leaking whether an email exists.
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (!user) {
    await logAudit({
      action: "AUTH_PASSWORD_FORGOT",
      actorId: null,
      targetId: null,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { email, result: "NO_SUCH_USER" },
    });
    return ok({ ok: true });
  }

  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30); // 30 min

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  const url = `${getBaseUrl()}/reset-password?token=${token}&email=${encodeURIComponent(email)}`;
  try {
    await sendMail({
      to: email,
      subject: "Recuperação de senha",
      text: `Use este link para redefinir sua senha (expira em 30 minutos): ${url}`,
    });

    await logAudit({
      action: "AUTH_PASSWORD_FORGOT",
      actorId: user.id,
      targetId: user.id,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { email, result: "EMAIL_SENT" },
    });
  } catch (err) {
    logError("Password reset email failed", { err });
    await logAudit({
      action: "AUTH_PASSWORD_FORGOT",
      actorId: user.id,
      targetId: user.id,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      metadata: { email, result: "EMAIL_SEND_FAILED" },
    });
  }

  return ok({ ok: true });
}

export const POST = apiHandler(POST_impl);

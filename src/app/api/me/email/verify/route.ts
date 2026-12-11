// src/app/api/me/email/verify/route.ts
import { createHash, randomBytes } from "crypto";

import { prisma } from "@/lib/prisma";
import { sendEmailVerificationEmail } from "@/lib/email";
import { resolveAppUrlOrDefault } from "@/lib/runtimeConfig";
import { apiHandler } from "@/lib/api-handler";
import { assertSameOrigin } from "@/lib/csrf";
import { requireUser } from "@/lib/authz";
import { badRequest, unauthorized, noContent, jsonError } from "@/lib/httpResponses";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";

async function POST_impl(req: Request) {
  const csrfError = assertSameOrigin(req);
  if (csrfError) return csrfError;

  const { user: authed } = await requireUser();

  const me = await prisma.user.findUnique({
    where: { id: authed.id },
    select: { id: true, email: true, name: true, emailVerified: true },
  });
  if (!me) return unauthorized("Unauthorized");

  if (me.emailVerified) return badRequest("Este e-mail já está verificado.");

  const identifier = me.email;
  if (!identifier) return badRequest("Usuário sem e-mail cadastrado.");

  const userKey = createHash("sha256").update(authed.id).digest("hex").slice(0, 24);
  const [ipLimit, userLimit] = await Promise.all([
    checkRateLimit({
      key: buildRateLimitKey("email-verification", req),
      limit: 5,
      windowMs: 60 * 60_000,
    }),
    checkRateLimit({
      key: `email-verification:user:${userKey}`,
      limit: 3,
      windowMs: 60 * 60_000,
    }),
  ]);
  const blockedLimit = !ipLimit.ok ? ipLimit : !userLimit.ok ? userLimit : null;
  if (blockedLimit) {
    const unavailable = blockedLimit.backend === "unavailable";
    return jsonError({
      code: unavailable ? "rate_limiter_unavailable" : "rate_limited",
      message: unavailable
        ? "O serviço de verificação está temporariamente indisponível. Tente novamente mais tarde."
        : "Muitos reenvios. Aguarde antes de tentar novamente.",
      status: unavailable ? 503 : 429,
      headers: { ...rateLimitHeaders(blockedLimit) },
    });
  }

  // clear old tokens for this email
  await prisma.verificationToken.deleteMany({ where: { identifier } });

  const token = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 24); // 24h

  await prisma.verificationToken.create({
    data: { identifier, token, expires },
  });

  const baseUrl = resolveAppUrlOrDefault(req);
  const verifyUrl = `${baseUrl}/api/verify-email?token=${encodeURIComponent(
    token
  )}&identifier=${encodeURIComponent(identifier)}`;

  await sendEmailVerificationEmail({
    to: identifier,
    verifyUrl,
    appUrl: baseUrl,
    userName: me.name,
  });

  return noContent();
}

export const POST = apiHandler(POST_impl);

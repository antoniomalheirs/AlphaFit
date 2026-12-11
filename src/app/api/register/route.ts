import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { assertSameOrigin } from "@/lib/csrf"; // Importação de segurança
import { z } from "zod";

import {
  buildRateLimitKey,
  checkRateLimit,
  rateLimitHeaders,
} from "@/lib/rateLimit";
import { validatePasswordStrength, PASSWORD_POLICY_HINT } from "@/lib/passwordPolicy";
import { parseBody } from "@/lib/api-utils";
import { logInfo } from "@/lib/logger";
import { startApiSpan } from "@/lib/telemetry";
import { recordAuditLog } from "@/lib/audit";
import { createRequestContext } from "@/lib/requestContext";
import { jsonError, jsonSuccess } from "@/lib/httpResponses";
import { apiHandler } from "@/lib/api-handler";

const registerSchema = z.object({
  name: z.string().max(120).optional(),
  email: z.string().email(),
  password: z.string(),
});

async function POST_impl(req: Request) {
  const { requestId, ip, userAgent } = createRequestContext(req);
  const span = startApiSpan("api.register", {
    route: "api/register",
    requestId,
    ip,
    userAgent,
  });

  // 🔐 CHECAGEM DE CSRF: Garante que a requisição é do mesmo domínio
  const csrfError = assertSameOrigin(req);
  if (csrfError) {
    span.end("error", { reason: "csrf" });
    return csrfError;
  }

  // Higher limits for test environment to allow E2E tests with multiple workers
  const isTestEnv = process.env.NODE_ENV === 'test' || process.env.FORCE_MEMORY_RATE_LIMIT === 'true';

  const identityKey = buildRateLimitKey("register", req);
  const criticalBucket = await checkRateLimit({
    key: identityKey,
    limit: isTestEnv ? 100 : 12,  // 100 for tests, 12 for production
    windowMs: 15 * 60_000,
  });

  const { data, errorResponse } = await parseBody(req, registerSchema, {
    requestId,
    route: "api/register",
  });

  if (errorResponse) {
    span.end("error", { reason: "invalid_body" });
    return errorResponse;
  }

  const { name, email, password } = data;

  // 1. Validação básica
  if (!email || !password) {
    span.end("error", { reason: "missing_fields" });
    return jsonError({
      code: "missing_fields",
      message: "E-mail e senha são obrigatórios.",
      requestId,
      status: 400,
    });
  }

  const normalizedEmail = email.trim().toLowerCase();

  const emailLimit = await checkRateLimit({
    key: `register:email:${normalizedEmail}`,
    limit: isTestEnv ? 50 : 5,  // 50 for tests, 5 for production
    windowMs: 60 * 60_000,
  });

  const failedLimit = [criticalBucket, emailLimit].find((r) => !r.ok);
  if (failedLimit) {
    span.end("error", { reason: "rate_limited", bucket: failedLimit.backend });
    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      requestId,
      status: 429,
      headers: rateLimitHeaders(failedLimit),
    });
  }

  const passwordCheck = validatePasswordStrength(password);
  if (!passwordCheck.valid) {
    span.end("error", { reason: "weak_password" });
    return jsonError({
      code: "weak_password",
      message: "Senha não atende à política de segurança.",
      requestId,
      status: 400,
      details: { reasons: passwordCheck.reasons, hint: PASSWORD_POLICY_HINT },
    });
  }

  logInfo("register.start", { requestId, ip, userAgent, email: normalizedEmail });

  // 2. Verifica duplicidade
  const exists = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  if (exists) {
    span.end("error", { reason: "email_exists" });
    return jsonError({
      code: "email_exists",
      message: "Este e-mail já está cadastrado.",
      requestId,
      status: 409,
      headers: rateLimitHeaders(emailLimit),
    });
  }

  // 3. Criptografa senha (centralizado com 12 rounds)
  const passwordHash = await hashPassword(password);

  // 4. Gera Username único (para satisfazer o banco se a coluna existir)
  // Pega o que vem antes do @ e adiciona números aleatórios
  const usernameBase = normalizedEmail.split("@")[0].replace(/[^a-zA-Z0-9]/g, "");
  const username = `${usernameBase}_${Math.floor(Math.random() * 100000)}`;

  logInfo("register.generate_username", { requestId, usernameBase, username });

  // 5. Cria no Banco
  const user = await prisma.user.create({
    data: {
      name: name || null,
      email: normalizedEmail,
      passwordHash,
      role: "PROVIDER",
      username: username, // Campo crucial para evitar erro de banco
      isPro: false,
    },
  });

  logInfo("register.success", { requestId, userId: user.id, backend: emailLimit.backend });

  await recordAuditLog({
    action: "user.register",
    actorId: user.id,
    actorRole: user.role,
    targetType: "User",
    targetId: user.id,
    requestId,
    ip,
    userAgent,
    metadata: { email: normalizedEmail },
  });

  span.end("ok", { userId: user.id });

  return jsonSuccess(
    { userId: user.id },
    { status: 201, requestId, headers: rateLimitHeaders(criticalBucket) },
  );
}

// Padronização: apiHandler para catch + responses consistentes
export const POST = apiHandler(POST_impl);

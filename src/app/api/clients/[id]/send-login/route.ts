// src/app/api/clients/[id]/send-login/route.ts
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/authz";
import { createHash, randomBytes } from "crypto";
import { hashPassword } from "@/lib/password";
import { sendClientWelcomeEmail } from "@/lib/email";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { assertSameOrigin } from "@/lib/csrf";
import { resolveAppUrlOrDefault } from "@/lib/runtimeConfig";
import { startApiSpan } from "@/lib/telemetry";
import { recordAuditLog } from "@/lib/audit";
import { createRequestContext } from "@/lib/requestContext";
import { jsonError, jsonSuccess, conflict } from "@/lib/httpResponses";
import { apiHandler } from "@/lib/api-handler";

type RouteContext = {
  params: Promise<{ id: string }>;
};

async function POST_impl(req: Request, context: RouteContext) {
  const { id: idStr } = await context.params;
  const { requestId, ip, userAgent } = createRequestContext(req);
  const span = startApiSpan("api.clients.send_login", {
    route: "api/clients/[id]/send-login",
    requestId,
    ip,
    userAgent,
  });

  // 1. Segurança: CSRF e Rate Limit
  const csrfError = assertSameOrigin(req);
  if (csrfError) {
    span.end("error", { reason: "csrf" });
    return csrfError;
  }

  // 2. Auth: ADMIN/PROVIDER
  const { user: actor, session } = await requireUser(["ADMIN", "PROVIDER"]);
  const userRole = actor.role;

  const id = Number(idStr);
  if (!Number.isSafeInteger(id) || id <= 0) {
    span.end("error", { reason: "not_found" });
    return jsonError({ code: "not_found", message: "Not found", requestId, status: 404 });
  }

  const client = await prisma.client.findFirst({
    where: userRole === "ADMIN" ? { id } : { id, ownerId: actor.id },
    select: { id: true, name: true, email: true, authUserId: true },
  });
  if (!client) {
    span.end("error", { reason: "not_found" });
    return jsonError({ code: "not_found", message: "Not found", requestId, status: 404 });
  }

  const rl = await checkRateLimit({
    key: buildRateLimitKey("send-login", req, `${actor.id}:${id}`),
    limit: 5,
    windowMs: 60 * 60_000,
  });
  if (!rl.ok) {
    span.end("error", { reason: "rate_limited", bucket: rl.backend });
    return jsonError({
      code: "rate_limited",
      message: "Muitas tentativas. Tente novamente mais tarde.",
      requestId,
      status: 429,
      headers: rateLimitHeaders(rl),
    });
  }

  if (!client || !client.email) {
    span.end("error", { reason: "client_missing_email" });
    return jsonError({
      code: "client_missing_email",
      message: "Cliente sem e-mail cadastrado.",
      requestId,
      status: 400,
    });
  }

  // Only issue a login link for an account already linked to this client, or
  // create a brand-new account. Never adopt or change another account by email.
  const normalizedEmail = client.email.trim().toLowerCase();
  let userId = client.authUserId;
  if (userId) {
    const linkedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true },
    });
    if (
      !linkedUser ||
      linkedUser.role !== "CLIENT" ||
      linkedUser.email.trim().toLowerCase() !== normalizedEmail
    ) {
      span.end("error", { reason: "linked_account_mismatch" });
      return conflict("O e-mail de contato difere do acesso vinculado. O cliente deve atualizar o próprio e-mail de login.");
    }
  } else {
    const existingUser = await prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: "insensitive" } },
      select: { id: true },
    });
    if (existingUser) {
      span.end("error", { reason: "email_already_has_account" });
      return conflict("Este e-mail já pertence a uma conta. O titular deve solicitar o vínculo pelo próprio acesso.");
    }

    try {
      const placeholderHash = await hashPassword(randomBytes(32).toString("hex"));
      const linkedUser = await prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            email: normalizedEmail,
            name: client.name,
            role: "CLIENT",
            passwordHash: placeholderHash,
          },
          select: { id: true },
        });
        const linked = await tx.client.updateMany({
          where: { id: client.id, authUserId: null },
          data: { authUserId: created.id },
        });
        if (linked.count !== 1) throw new Error("CLIENT_LOGIN_LINK_CHANGED");
        return created;
      });
      userId = linkedUser.id;
    } catch (error) {
      const code = typeof error === "object" && error !== null && "code" in error
        ? (error as { code?: unknown }).code
        : undefined;
      if (code === "P2002" || (error instanceof Error && error.message === "CLIENT_LOGIN_LINK_CHANGED")) {
        span.end("error", { reason: "email_or_link_conflict" });
        return conflict("Não foi possível vincular este e-mail. Confirme se ele já pertence a uma conta ou cliente.");
      }
      throw error;
    }
  }

  // 5. Gerar Token de Reset de Senha (usa PasswordResetToken para compatibilidade com /reset-password)
  // Limpa tokens antigos para não acumular lixo
  await prisma.passwordResetToken.deleteMany({ where: { userId } });

  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  // Validade de 48h para o convite inicial
  const expires = new Date(Date.now() + 1000 * 60 * 60 * 48);

  await prisma.passwordResetToken.create({
    data: { userId, tokenHash, expiresAt: expires },
  });

  // 6. Montar Link e Enviar E-mail
  const appUrl = resolveAppUrlOrDefault(req);

  // Aponta para a página de reset-password existente
  const actionLink = `${appUrl}/reset-password?token=${encodeURIComponent(
    token
  )}&email=${encodeURIComponent(client.email)}`;

  try {
    await sendClientWelcomeEmail({
      to: client.email,
      clientName: client.name,
      actionLink,
      providerName: session.user?.name ?? actor.email,
    });
  } catch (err) {
    await prisma.passwordResetToken.deleteMany({ where: { tokenHash } }).catch(() => undefined);
    span.end("error", { reason: "email_failed", message: String(err) });
    return jsonError({
      code: "email_failed",
      message: "Erro ao enviar e-mail. Verifique o servidor SMTP.",
      requestId,
      status: 500,
    });
  }

  await recordAuditLog({
    action: "client.send_login",
    actorId: actor.id,
    actorRole: userRole,
    targetType: "Client",
    targetId: client.id,
    requestId,
    ip,
    userAgent,
    metadata: { email: client.email },
  });

  span.end("ok", { clientId: client.id });

  return jsonSuccess(
    { ok: true, sentTo: client.email },
    { requestId, headers: { ...rateLimitHeaders(rl) } },
  );
}

// Padronização: apiHandler para catch + responses consistentes
export const POST = apiHandler(POST_impl);

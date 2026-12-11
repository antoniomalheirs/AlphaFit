// src/lib/csrf.ts
// Proteção simples de CSRF baseada em Same-Origin.
// Em produção, compara o header Origin/Referer com a URL de aplicação configurada.

import { resolveAppOrigin } from "@/lib/runtimeConfig";

export function assertSameOrigin(req: Request): Response | null {
  // Em dev, não bloqueia nada para não atrapalhar testes.
  if (process.env.NODE_ENV !== "production") {
    return null;
  }

  const origin = req.headers.get("origin") ?? req.headers.get("referer");
  const allowed = resolveAppOrigin(req);

  if (!allowed) {
    return new Response("Origin validation not configured", { status: 500 });
  }

  // Se a requisição tem header Authorization (Bearer), assume-se que é um cliente API/Mobile
  // que não sofre de CSRF baseado em cookies (browser não envia Authorization automaticamente).
  if (req.headers.get("authorization")) {
    return null;
  }

  if (!origin) {
    return new Response("Missing origin", { status: 403 });
  }

  try {
    const reqOrigin = new URL(origin).origin;
    const allowedOrigin = new URL(allowed).origin;
    const requestUrl = new URL(req.url);
    const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
    const requestHost = forwardedHost || req.headers.get("host") || requestUrl.host;
    const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const requestProto = forwardedProto || requestUrl.protocol.replace(":", "");
    const requestOrigin = new URL(`${requestProto}://${requestHost}`).origin;

    // The configured canonical origin may be localhost in a LAN/mobile preview.
    // Accept the browser origin when it matches the host that received this request.
    if (reqOrigin !== allowedOrigin && reqOrigin !== requestOrigin) {
      return new Response("Invalid origin", { status: 403 });
    }
  } catch {
    return new Response("Invalid origin", { status: 403 });
  }

  return null;
}

// src/proxy.ts
import { NextResponse } from "next/server";
import { withAuth } from "next-auth/middleware";
import { getToken } from "next-auth/jwt";

const isDev = process.env.NODE_ENV === "development";

function buildCsp(nonce: string, requestUrl: string) {
  // Do not make browsers upgrade LAN production previews served over HTTP to
  // HTTPS. Those preview servers do not terminate TLS, so CSS and JS assets
  // would fail with ERR_SSL_PROTOCOL_ERROR. Public HTTPS deployments retain
  // the mixed-content protection.
  const isHttpsRequest = new URL(requestUrl).protocol === "https:";

  return [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}'${isDev ? " 'unsafe-eval'" : ""} https://va.vercel-scripts.com`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' https://fonts.gstatic.com",
    "connect-src 'self' https://*.stripe.com https://*.upstash.io https://*.supabase.co https://uploadthing.com https://*.uploadthing.com https://api.uploadthing.com https://*.ingest.uploadthing.com https://*.ufs.sh https://utfs.io https://va.vercel-scripts.com https://*.sentry.io https://*.ingest.sentry.io",
    "frame-src 'self' https://*.stripe.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://www.instagram.com https://www.tiktok.com https://www.facebook.com https://www.dailymotion.com",
    "media-src 'self' https: blob:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "base-uri 'self'",
    "form-action 'self' https://*.stripe.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    ...(!isDev && isHttpsRequest ? ["upgrade-insecure-requests"] : []),
    "report-uri /api/csp-report",
  ].join("; ");
}

function responseWithCsp(req: Request, response?: NextResponse) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, req.url);
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const result = response ?? NextResponse.next({ request: { headers: requestHeaders } });
  result.headers.set("Content-Security-Policy", csp);
  return result;
}

export default withAuth(
  async function middleware(req) {
    // 1. Verifica se o usuário tem sessão válida
    const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
    const isAuth = !!token;

    // 2. Páginas públicas que usuário logado NÃO deve ver (Home, Login, Cadastro)
    const isAuthPage =
      req.nextUrl.pathname === "/" ||
      req.nextUrl.pathname.startsWith("/login") ||
      req.nextUrl.pathname.startsWith("/register") ||
      req.nextUrl.pathname.startsWith("/forgot-password") ||
      req.nextUrl.pathname.startsWith("/reset-password") ||
      req.nextUrl.pathname.startsWith("/hits-heatmap");

    // 3. Lógica de Redirecionamento
    if (isAuthPage) {
      if (isAuth) {
        // Se está logado e tentou entrar na Home/Login, joga pro App
        return responseWithCsp(req, NextResponse.redirect(new URL("/app", req.url)));
      }
      // Se não está logado, deixa ver a Home/Login
      return responseWithCsp(req);
    }

    // 4. Rotas protegidas (que não são as isAuthPage):
    // O withAuth padrão já barra automaticamente quem não tem token.
    return responseWithCsp(req);
  },
  {
    pages: { signIn: "/login" },
    callbacks: {
      async authorized({ req, token }) {
        const path = req.nextUrl.pathname;
        const isPublicPage =
          path === "/" ||
          path.startsWith("/login") ||
          path.startsWith("/register") ||
          path.startsWith("/forgot-password") ||
          path.startsWith("/reset-password") ||
          path.startsWith("/hits-heatmap");
        return isPublicPage || !!token;
      },
    },
  }
);

export const config = {
  matcher: [
    /*
     * Matcher atualizado para Next.js 16:
     * - Inclui a raiz "/" para permitir o redirect automático ao abrir o app.
     * - Ignora rotas de API, assets PWA (sw.js, manifest.json, offline.html) e arquivos estáticos.
     */
    "/((?!api|_next/static|_next/image|favicon.ico|sw\\.js|push-sw\\.js|manifest\\.json|offline\\.html|workbox-.*\\.js|worker-.*\\.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

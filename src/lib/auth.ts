import NextAuth, { type NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import bcrypt from "bcrypt";
import { createHash } from "node:crypto";
import type { JWT } from "next-auth/jwt";
import type { Role } from "@/features/auth/roles";
import { prisma, prismaBase } from "@/lib/prisma";
import { logError, logInfo, logWarn } from "@/lib/logger";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
} from "@/lib/rateLimit";
import { recordAuditLog } from "@/lib/audit";
import { startApiSpan } from "@/lib/telemetry";
import { recordUserSession } from "@/lib/sessionManager";
import { consumeWebLoginTOTP } from "@/lib/totpReplay";

type AppUser = {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
  role?: Role;
  ip?: string | null;
  userAgent?: string | null;
};

type JWTWithIdAndRole = JWT & {
  id?: string;
  role?: Role;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  sessionId?: string; // For session management
  ip?: string | null;
  userAgent?: string | null;
};

const isProduction = process.env.NODE_ENV === "production";

export const authOptions: NextAuthOptions = {
  // Use uma string fixa se a variável de ambiente falhar, apenas para teste local
  secret: process.env.NEXTAUTH_SECRET,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  adapter: PrismaAdapter(prismaBase as any), // Cast needed: generated client type differs from @prisma/client
  session: { strategy: "jwt" },
  // NOTE: NextAuth automatically applies secure cookie flags (HttpOnly, Secure, SameSite)
  // in production when NEXTAUTH_URL uses HTTPS. No custom config needed.
  pages: {
    signIn: "/login",
    signOut: "/login" // Redirect to login after logout
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Senha", type: "password" },
        tfaCode: { label: "Código 2FA", type: "text" }, // Optional 2FA code
      },
      async authorize(credentials, req): Promise<AppUser | null> {
        // NextAuth passa um objeto "RequestInternal" (não é NextApiRequest e nem o Request Web completo).
        // Para o rate limit e logs, só precisamos de headers (e opcionalmente ip).
        const requestId =
          (globalThis.crypto as unknown as { randomUUID?: () => string })?.randomUUID?.() ??
          `${Date.now()}-${Math.random().toString(16).slice(2)}`;

        const rawHeaders = (req as { headers?: Headers | Record<string, string> })?.headers;
        const reqMeta = {
          headers: rawHeaders instanceof Headers ? rawHeaders : rawHeaders ? new Headers(rawHeaders) : undefined,
        };
        const ip = getClientIp(reqMeta);
        const userAgent = getUserAgent(reqMeta);


        const span = startApiSpan("auth.credentials", {
          route: "auth/credentials",
          requestId,
          ip,
          userAgent,
        });

        if (!credentials?.email || !credentials?.password) {

          logWarn("auth.credentials.missing_fields", { requestId, ip, userAgent });
          span.end("error", { reason: "missing_fields" });
          return null;
        }


        const email = credentials.email.trim().toLowerCase();
        const accountHash = createHash("sha256").update(email).digest("hex");
        const ipHash = ip !== "unknown" ? createHash("sha256").update(ip).digest("hex") : null;
        const [accountLimit, ipLimit] = await Promise.all([
          checkRateLimit({ key: `auth:account:${accountHash}`, limit: 20, windowMs: 15 * 60_000 }),
          ipHash
            ? checkRateLimit({ key: `auth:ip:${ipHash}`, limit: 60, windowMs: 15 * 60_000 })
            : Promise.resolve(null),
        ]);
        const rateResult = !accountLimit.ok ? accountLimit : ipLimit ?? accountLimit;

        if (!accountLimit.ok || ipLimit?.ok === false) {

          logWarn("auth.credentials.rate_limited", {
            requestId,
            ip,
            userAgent,
            email,
            backend: rateResult.backend,
          });
          span.end("error", { reason: "rate_limited", backend: rateResult.backend });
          return null;
        }

        try {

          const user = await prisma.user.findUnique({
            where: { email },
          });

          if (!user) {

            logWarn("auth.credentials.user_not_found", { requestId, email, ip });
            span.end("error", { reason: "user_not_found" });
            return null;
          }


          if (!user.passwordHash) {

            logWarn("auth.credentials.password_missing", { requestId, email, ip });
            span.end("error", { reason: "password_missing" });
            return null;
          }

          const isValid = await bcrypt.compare(credentials.password, user.passwordHash);

          if (!isValid) {

            logWarn("auth.credentials.invalid_password", { requestId, email, ip });
            span.end("error", { reason: "invalid_password" });
            return null;
          }


          // ============================================
          // 2FA VERIFICATION - MANDATORY IF ENABLED
          // ============================================
          if (user.twoFactorEnabled && user.twoFactorSecret) {
            const tfaCode = credentials.tfaCode;

            if (!tfaCode) {

              // 2FA is required but no code provided - reject login
              logWarn("auth.credentials.2fa_required", { requestId, email, ip });
              span.end("error", { reason: "2fa_required" });
              return null;
            }

            const tfaResult = await consumeWebLoginTOTP(user.id, user.twoFactorSecret, tfaCode);

            if (tfaResult !== "accepted") {

              logWarn("auth.credentials.2fa_invalid_or_replayed", { requestId, email, ip, reason: tfaResult });
              span.end("error", { reason: tfaResult === "replayed" ? "2fa_replayed" : "2fa_invalid" });
              return null;
            }

            logInfo("auth.credentials.2fa_verified", { requestId, userId: user.id, ip });
          }
          // ============================================

          logInfo("auth.credentials.success", {
            requestId,
            userId: user.id,
            ip,
            backend: rateResult.backend,
          });

          await recordAuditLog({
            action: "user.login",
            actorId: user.id,
            actorRole: user.role as Role,
            targetType: "User",
            targetId: user.id,
            requestId,
            ip,
            userAgent,
          });

          span.end("ok", { userId: user.id });

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            image: user.image,
            role: (user.role as Role | null) ?? "PROVIDER",
            // Pass IP and UserAgent to JWT callback for session recording
            ip,
            userAgent,
          };
        } catch (error) {
          logError("auth.credentials.error", {
            requestId,
            ip,
            email,
            message: (error as Error)?.message,
          });
          span.end("error", { message: (error as Error)?.message });
          return null;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      const t = token as JWTWithIdAndRole;
      if (user) {
        const u = user as AppUser & { ip?: string; userAgent?: string };
        t.id = u.id;
        t.role = u.role ?? "PROVIDER";
        t.email = u.email;
        t.name = u.name;
        t.image = u.image;

        // Generate session ID and record session on first login
        if (!t.sessionId) {
          t.sessionId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
          t.ip = u.ip;
          t.userAgent = u.userAgent;

          // Persist the server-side session before issuing a JWT that depends on it.
          await recordUserSession({
            userId: u.id,
            sessionToken: t.sessionId,
            ipAddress: u.ip,
            userAgent: u.userAgent,
          });
        }
      }

      // Check if session has been revoked (on every token refresh)
      if (t.sessionId && t.id) {
        try {
          const { isSessionRevoked } = await import("@/lib/sessionManager");
          const isRevoked = await isSessionRevoked(t.sessionId);
          if (isRevoked) {
            // Return empty token to force logout
            logInfo("auth.session.revoked", { userId: t.id, sessionId: t.sessionId });
            return {} as JWTWithIdAndRole;
          }
        } catch (err) {
          // Do not accept a session when its revocation state cannot be verified.
          console.error("[SessionManager] Failed to check session revocation:", err);
          return {} as JWTWithIdAndRole;
        }
      }

      return t;
    },
    async session({ session, token }) {
      const t = token as JWTWithIdAndRole;
      return {
        ...session,
        user: {
          ...session.user,
          id: t.id as string,
          role: (t.role ?? "PROVIDER") as Role,
          email: t.email ?? session.user?.email ?? "",
          name: t.name ?? session.user?.name ?? null,
          image: t.image ?? session.user?.image ?? null,
        },
      };
    },
  },
  events: {
    async signOut({ token }) {
      // Revoke the session when user logs out
      const t = token as JWTWithIdAndRole | undefined;
      if (t?.sessionId && t?.id) {
        try {
          const { revokeSession } = await import("@/lib/sessionManager");
          // Find and revoke the session by token
          const { prisma } = await import("@/lib/prisma");
          const session = await prisma.userSession.findFirst({
            where: { sessionToken: t.sessionId },
          });
          if (session) {
            await revokeSession(session.id, t.id);
            logInfo("auth.session.logout", { userId: t.id, sessionId: t.sessionId });
          }
        } catch (err) {
          console.error("[SessionManager] Failed to revoke session on logout:", err);
        }
      }
    },
  },
  debug: !isProduction, // Evita logs verbosos em produção
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };

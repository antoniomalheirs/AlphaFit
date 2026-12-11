// src/lib/authz.ts
import { prisma } from "@/lib/prisma";
import { recordDbQuery } from "@/lib/metrics";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { headers } from "next/headers";
import type { Role } from "@/features/auth/roles";
import { isSessionRevoked } from "@/lib/sessionManager";

// Helper to get and validate session
async function requireSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) {
    throw new Response("Unauthorized", { status: 401 });
  }
  return session;
}

export type AuthedContext = {
  user: { id: string; email: string; role: Role };
  session: Awaited<ReturnType<typeof requireSession>>;
};

type UserLike = AuthedContext["user"] | AuthedContext;

function unwrapUser(input: UserLike): AuthedContext["user"] {
  return (input as AuthedContext).user
    ? (input as AuthedContext).user
    : (input as AuthedContext["user"]);
}

// Performance test bypass configuration
// SECURITY: No hardcoded fallback - must be explicitly set in environment
const PERF_TEST_KEY = process.env.PERF_TEST_KEY;
// The bypass requires an explicit opt-in, a key, and a non-production runtime.
const isPerfTestEnabled =
  process.env.NODE_ENV !== "production" &&
  process.env.PERF_TEST_ENABLED === "true";

// Validate that PERF_TEST_KEY is set when bypass is enabled
if (isPerfTestEnabled && !PERF_TEST_KEY) {
  console.warn("[SECURITY] PERF_TEST_KEY not set. Performance test bypass will be disabled.");
}

// In-memory cache for performance test user (avoids DB query on every request)
let cachedPerfTestUser: { id: string; email: string; role: string } | null | undefined = undefined;
let cachedPerfTestContext: AuthedContext | null = null;

/**
 * Check if request has valid performance test bypass header.
 * Requires PERF_TEST_ENABLED=true, a configured key, and a non-production environment.
 * 
 * OPTIMIZATION: Caches the test user in memory to avoid database queries
 * on every single request during load testing, which would otherwise
 * cause significant DB contention and failures.
 */
async function checkPerfTestBypass(): Promise<AuthedContext | null> {
  // SECURITY: Bypass only works if:
  // 1. PERF_TEST_ENABLED is explicitly true outside production
  // 2. PERF_TEST_KEY is explicitly set in environment
  if (!isPerfTestEnabled || !PERF_TEST_KEY) return null;

  try {
    const headersList = await headers();
    const testKey = headersList.get("x-perf-test-key");

    if (testKey === PERF_TEST_KEY) {
      // Return cached context if we already have it
      if (cachedPerfTestContext) {
        return cachedPerfTestContext;
      }

      // First request: fetch user from DB and cache it
      if (cachedPerfTestUser === undefined) {
        // Find ANY user to use for testing (prefer PROVIDER, but accept any)
        let testUser = await prisma.user.findFirst({
          where: { role: "PROVIDER" },
          select: { id: true, email: true, role: true },
        });

        // If no PROVIDER user, try any user
        if (!testUser) {
          testUser = await prisma.user.findFirst({
            select: { id: true, email: true, role: true },
          });
        }

        // Cache the result (even if null, to avoid repeated queries)
        cachedPerfTestUser = testUser;
      }

      // If no user in DB, use a fake context
      if (!cachedPerfTestUser) {
        console.log("[PERF-BYPASS] No users in DB, using fake test context (cached)");
        cachedPerfTestContext = {
          user: { id: "perf-test-user-id", email: "perftest@test.com", role: "PROVIDER" as Role },
          session: {
            user: { id: "perf-test-user-id", email: "perftest@test.com", name: "Perf Test User" },
            expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
          } as unknown as AuthedContext["session"],
        };
        return cachedPerfTestContext;
      }

      // Build and cache the context
      cachedPerfTestContext = {
        user: { id: cachedPerfTestUser.id, email: cachedPerfTestUser.email, role: cachedPerfTestUser.role as Role },
        session: {
          user: { id: cachedPerfTestUser.id, email: cachedPerfTestUser.email, name: "Perf Test User" },
          expires: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        } as unknown as AuthedContext["session"],
      };

      console.log("[PERF-BYPASS] Using cached user:", cachedPerfTestUser.email);
      return cachedPerfTestContext;
    }
  } catch (e) {
    console.log("[PERF-BYPASS] Error:", (e as Error).message);
  }

  return null;
}

/**
 * Fetches the authenticated User (by session email) and optionally enforces roles.
 * Throws a Response (401/403/500) so apiHandler can return a consistent payload.
 * 
 * In non-production environments, accepts X-Perf-Test-Key header for bypass.
 */
export async function requireUser(roles?: Role[]): Promise<AuthedContext> {
  // Check for performance test bypass first (non-production only)
  const perfTestContext = await checkPerfTestBypass();
  if (perfTestContext) {
    // Validate role if needed
    if (roles && roles.length > 0 && !roles.includes(perfTestContext.user.role)) {
      throw new Response("Forbidden", { status: 403 });
    }
    return perfTestContext;
  }

  // ===============================================
  // 1. Mobile Strategy: Check Authorization Header
  // ===============================================
  const headersList = await headers();
  const authHeader = headersList.get("authorization");

  if (authHeader && authHeader.startsWith("Bearer ")) {
    const tokenStr = authHeader.split(" ")[1];
    try {
      // Dynamic import to avoid issues if next-auth/jwt is not tree-shaken well in edge (though authz is server-only)
      const { decode } = await import("next-auth/jwt");

      // Use ONLY NEXTAUTH_SECRET to match mobile login encoding
      const secret = process.env.NEXTAUTH_SECRET;

      if (!secret) throw new Response("Unauthorized", { status: 401 });

      const decoded = await decode({ token: tokenStr, secret });
      if (!decoded?.sub || !decoded.email || typeof decoded.sessionId !== "string") {
        throw new Response("Unauthorized", { status: 401 });
      }

      // A Bearer token is valid only while its server-side session exists and
      // remains active. Fail closed if the session store cannot be checked.
      if (await isSessionRevoked(decoded.sessionId)) {
        throw new Response("Unauthorized", { status: 401 });
      }

      const user = await prisma.user.findUnique({
        where: { id: decoded.sub },
        select: { id: true, email: true, role: true }
      });
      if (!user || user.email.toLowerCase() !== String(decoded.email).toLowerCase()) {
        throw new Response("Unauthorized", { status: 401 });
      }
      if (roles && roles.length > 0 && !roles.includes(user.role as Role)) {
        throw new Response("Forbidden", { status: 403 });
      }

      return {
        session: {
          user: {
            name: decoded.name as string | null,
            email: user.email,
            image: decoded.picture as string | null,
            id: user.id
          },
          expires: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
        } as unknown as AuthedContext["session"],
        user: { id: user.id, email: user.email, role: user.role as Role }
      };
    } catch (e) {
      if (e instanceof Response) throw e;
      console.error("[Mobile Auth] Token verification failed:", e);
      throw new Response("Unauthorized", { status: 401 });
    }
  }

  // Normal authentication flow
  const session = await requireSession();
  const email = session.user?.email;

  if (!email) {
    throw new Response("Unauthorized", { status: 401 });
  }

  const userLookupStartedAt = Date.now();
  let user: { id: string; email: string; role: Role } | null;
  try {
    user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, role: true },
    });
  } finally {
    recordDbQuery("findUnique", "UserAuthz", Date.now() - userLookupStartedAt);
  }

  if (!user) {
    throw new Response("Unauthorized", { status: 401 });
  }

  if (roles && roles.length > 0 && !roles.includes(user.role as Role)) {
    throw new Response("Forbidden", { status: 403 });
  }

  return { session, user: { id: user.id, email: user.email, role: user.role as Role } };
}

// Backwards-compatible helpers used by the hardening/padronização routes.
export const requireDbUser = requireUser;


// Provider/Admin enforcement: can be used as assertion OR to fetch context.
export function requireProviderOrAdmin(user: UserLike): void;
export async function requireProviderOrAdmin(): Promise<AuthedContext>;
export async function requireProviderOrAdmin(user?: UserLike) {
  if (user) {
    const u = unwrapUser(user);
    if (u.role !== "PROVIDER" && u.role !== "ADMIN") {
      throw new Response("Forbidden", { status: 403 });
    }
    return;
  }
  return requireUser(["PROVIDER", "ADMIN"] as Role[]);
}


/**
 * Backwards-compatible helper used by some routes that already have a session.
 * Returns the db user + the provided session.
 */
export async function getDbUserFromSession(): Promise<AuthedContext>;
export async function getDbUserFromSession(
  session: Awaited<ReturnType<typeof requireSession>>
): Promise<AuthedContext>;
export async function getDbUserFromSession(
  session?: Awaited<ReturnType<typeof requireSession>>
): Promise<AuthedContext> {
  const s = session ?? (await requireSession());
  const email = s.user?.email;

  if (!email) {
    throw new Response("Unauthorized", { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, role: true },
  });

  if (!user) {
    throw new Response("Unauthorized", { status: 401 });
  }

  return { session: s, user: { id: user.id, email: user.email, role: user.role as Role } };
}

/**
 * Enforce one or more roles.
 * Example: await requireRole(["ADMIN"])
 */

export function requireRole(user: UserLike, roles: Role[]): void;
export async function requireRole(roles: Role[]): Promise<AuthedContext>;
export async function requireRole(arg1: UserLike | Role[], arg2?: Role[]) {
  if (Array.isArray(arg1)) {
    const roles = arg1 as Role[];
    return requireUser(roles);
  }
  const user = unwrapUser(arg1 as UserLike);
  const roles = arg2 as Role[];
  if (!roles || roles.length === 0) return;
  if (!roles.includes(user.role)) {
    throw new Response("Forbidden", { status: 403 });
  }
  return;
}

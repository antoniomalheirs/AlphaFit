import { z } from "zod";
import { logWarn } from "@/lib/logger";

const envSchema = z.object({
  NODE_ENV: z.string().optional(),
  TURSO_DATABASE_URL: z.string().trim().optional(),
  TURSO_AUTH_TOKEN: z.string().trim().optional(),
  TURSODEV_AUTH_TOKEN: z.string().trim().optional(), // New variable
  DATABASE_URL: z.string().trim().optional(),
  DATABASE_URL_UNPOOLED: z.string().trim().optional(),
  TURSODEV_DATABASE_URL: z.string().trim().optional(),
  NEXTAUTH_URL: z.string().trim().optional(),
  APP_URL: z.string().trim().optional(),
  APP_BASE_URL: z.string().trim().optional(),
  NEXT_PUBLIC_APP_URL: z.string().trim().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  logWarn("env.parse_failed", { issues: parsed.error.issues });
}

const env = parsed.success ? parsed.data : envSchema.parse({});

function normalizeOrigin(url: string | undefined | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

function originFromFallback(fallback?: Request | URL | string | null): string | null {
  if (!fallback) return null;
  try {
    if (typeof fallback === "string") {
      return new URL(fallback).origin;
    }
    if (fallback instanceof URL) {
      return fallback.origin;
    }
    if (typeof (fallback as Request).url === "string") {
      return new URL((fallback as Request).url).origin;
    }
  } catch {
    return null;
  }
  return null;
}

const envPrimaryOrigin =
  normalizeOrigin(env.NEXTAUTH_URL) ??
  normalizeOrigin(env.APP_URL) ??
  normalizeOrigin(env.APP_BASE_URL);

export function resolveAppOrigin(fallback?: Request | URL | string | null): string | null {
  return envPrimaryOrigin ?? originFromFallback(fallback);
}

export function resolveAppUrlOrDefault(
  fallback?: Request | URL | string | null,
  defaultUrl = "http://localhost:3003",
): string {
  return resolveAppOrigin(fallback) ?? defaultUrl;
}

export function resolveDatabaseConnection(): { url: string | null; authToken: string | null } {
  const nodeEnv = env.NODE_ENV ?? "development";

  let url: string | null = null;
  let authToken: string | null = null;

  // STRICT TURSODEV ONLY for Test and Development
  if (nodeEnv === "test" || nodeEnv === "development") {
    url = env.TURSODEV_DATABASE_URL ?? null;
    authToken = env.TURSODEV_AUTH_TOKEN ?? null;
  } else {
    // Production / Other
    // STRICT TURSO ONLY: No fallbacks to generic DATABASE_URL
    url = env.TURSO_DATABASE_URL ?? null;
    authToken = env.TURSO_AUTH_TOKEN ?? null;
  }

  if (!url) {
    logWarn("database.url_missing", {
      message: `Nenhuma URL de banco encontrada para ambiente ${nodeEnv}. Verifique TURSODEV_DATABASE_URL (Dev/Test) ou TURSO_DATABASE_URL/DATABASE_URL (Prod).`,
    });
  }

  return { url, authToken };
}

export const runtimeConfig = {
  nodeEnv: env.NODE_ENV ?? "development",
  appOrigin: envPrimaryOrigin,
  tursoDevDatabaseUrl: env.TURSODEV_DATABASE_URL ?? null,
  tursoDatabaseUrl: env.TURSO_DATABASE_URL ?? null,
  tursoAuthToken: env.TURSO_AUTH_TOKEN ?? null,
  tursoDevAuthToken: env.TURSODEV_AUTH_TOKEN ?? null,
  databaseUrl: env.DATABASE_URL ?? null,
  databaseUrlUnpooled: env.DATABASE_URL_UNPOOLED ?? null,
};

// Backwards-compatible alias (used by some routes)
export function getBaseUrl(fallback?: Request | URL | string | null) {
  return resolveAppUrlOrDefault(fallback);
}

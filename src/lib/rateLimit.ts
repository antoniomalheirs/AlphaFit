// src/lib/rateLimit.ts
// Rate limiting híbrido: Redis (Upstash) se configurado, ou Memória (fallback)

import { logWarn } from "@/lib/logger";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import {
  getRedisClient,
  redisExpire,
  redisIncrAndTtl,
  type RedisClient,
} from "@/lib/redis";

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
  backend: "memory" | "redis" | "unavailable";
};

export type RateLimitOptions = {
  key: string;
  limit: number;
  windowMs: number;
};

export type CriticalRoute =
  | "register"
  | "auth"
  | "two-factor-check"
  | "two-factor-verify"
  | "forgot"
  | "password-reset"
  | "password-update"
  | "send-login"
  | "feedback-thread"
  | "feedback-message"
  | "sets-progress"
  | "day-done"
  | "clients-mutate"
  | "client-tasks-mutate"
  | "exercise-templates-mutate"
  | "assessments-mutate"
  | "todos-mutate"
  | "push-subscribe"
  | "push-unsubscribe"
  | "push-send"
  | "leaderboard"
  | "achievements"
  | "daily-bonus-status"
  | "daily-bonus-claim"
  | "csp-report"
  | "mobile-login"
  | "account-2fa-setup"
  | "account-2fa-verify"
  | "account-2fa-disable"
  | "email-verification"
  | "heatmap";

export type RateLimitRequestLike =
  | Request
  | {
    headers?: Headers | Record<string, string | string[] | undefined>;
    ip?: string | null;
  };

// === REDIS BACKEND ===
const redis: RedisClient | null = getRedisClient();
const redisInitialized = redis !== null;
const REDIS_FAILURE_COOLDOWN_MS = 5_000;
let redisUnavailableUntil = 0;

if (redisInitialized && process.env.NODE_ENV !== "test") {
  console.log("✅ [RateLimit] Redis distribuído ativado (Auto-detect)");
} else if (!redisInitialized && process.env.NODE_ENV === "production") {
  console.warn("⚠️ [RateLimit] Redis não configurado. Rate limits de produção serão bloqueados.");
}

// === MEMORY BACKEND (Fallback) ===
const memoryBuckets = new Map<string, { count: number; resetAt: number }>();
let warnedMemoryFallback = false;

function logMemoryFallbackWarning() {
  if (!warnedMemoryFallback && !redisInitialized && process.env.NODE_ENV === "production") {
    logWarn("rate_limit.memory_only", {
      message: "⚠️ Rate limiting usando fallback em memória (Sem Redis configurado).",
    });
    warnedMemoryFallback = true;
  }
}

/**
 * Cleanup apenas para memória. No Redis o TTL cuida disso.
 */
export async function cleanupRateLimitBuckets(now = Date.now()) {
  if (redisInitialized) {
    return { backend: "redis" as const, removed: 0, memoryRemoved: 0 };
  }

  let memoryRemoved = 0;
  for (const [key, bucket] of memoryBuckets.entries()) {
    if (bucket.resetAt <= now) {
      memoryBuckets.delete(key);
      memoryRemoved += 1;
    }
  }

  return { backend: "memory" as const, removed: memoryRemoved, memoryRemoved };
}

async function checkRateLimitRedis(opts: RateLimitOptions, client: RedisClient): Promise<RateLimitResult> {
  const now = Date.now();
  const key = `rl:${opts.key}`; // Namespace para evitar colisão

  if (process.env.NODE_ENV === "production" && redisUnavailableUntil > now) {
    return unavailableRateLimitResult(opts);
  }

  try {
    // Pipeline para atomacidade e performance:
    // 1. INCR (incrementa contador)
    // 2. TTL (pega tempo restante)
    const [count, ttl] = await redisIncrAndTtl(client, key);
    redisUnavailableUntil = 0;

    // Se for o primeiro request (count === 1), define o TTL
    // Se TTL for -1 (sem expiração), também define o TTL para garantir
    if (count === 1 || ttl === -1) {
      await redisExpire(client, key, Math.ceil(opts.windowMs / 1000));
    }

    // Calcula resetAt baseado no TTL do Redis
    // Se TTL < 0 (expirado ou erro), assume windowMs
    const effectiveTtl = ttl > 0 ? ttl : Math.ceil(opts.windowMs / 1000);
    const resetAt = now + (effectiveTtl * 1000);

    // Verifica limite
    if (count > opts.limit) {
      return {
        ok: false,
        remaining: 0,
        resetAt,
        limit: opts.limit,
        backend: "redis"
      };
    }

    return {
      ok: true,
      remaining: Math.max(0, opts.limit - count),
      resetAt,
      limit: opts.limit,
      backend: "redis"
    };

  } catch (error) {
    // Em produção, um contador local não é compartilhado entre instâncias.
    // Bloqueia até o Redis voltar, preservando o limite global.
    if (process.env.NODE_ENV === "production") {
      redisUnavailableUntil = Date.now() + REDIS_FAILURE_COOLDOWN_MS;
      console.error("❌ [RateLimit] Redis indisponível; circuit breaker ativado:", error);
      return unavailableRateLimitResult(opts);
    }

    // Em desenvolvimento/testes, mantém fallback local para facilitar uso.
    console.error("❌ [RateLimit] Erro no Redis:", error);
    return checkRateLimitMemory(opts);
  }
}

function unavailableRateLimitResult(opts: RateLimitOptions): RateLimitResult {
  return {
    ok: false,
    remaining: 0,
    resetAt: Date.now() + opts.windowMs,
    limit: opts.limit,
    backend: "unavailable",
  };
}

async function checkRateLimitMemory(opts: RateLimitOptions): Promise<RateLimitResult> {
  logMemoryFallbackWarning();

  const now = Date.now();
  const existing = memoryBuckets.get(opts.key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + opts.windowMs;
    memoryBuckets.set(opts.key, { count: 1, resetAt });
    return { ok: true, remaining: opts.limit - 1, resetAt, limit: opts.limit, backend: "memory" };
  }

  if (existing.count >= opts.limit) {
    return { ok: false, remaining: 0, resetAt: existing.resetAt, limit: opts.limit, backend: "memory" };
  }

  existing.count += 1;
  memoryBuckets.set(opts.key, existing);

  return {
    ok: true,
    remaining: Math.max(0, opts.limit - existing.count),
    resetAt: existing.resetAt,
    limit: opts.limit,
    backend: "memory",
  };
}

export async function checkRateLimit(
  opts: RateLimitOptions,
): Promise<RateLimitResult> {
  // Special case: zero limit means unlimited
  if (opts.limit === 0) {
    const resetAt = Date.now() + opts.windowMs;
    return { ok: true, remaining: 0, resetAt, limit: 0, backend: "memory" };
  }

  // Force memory backend for testing (checked at runtime, not import time)
  const forceMemory = process.env.FORCE_MEMORY_RATE_LIMIT === "true";

  // Tenta Redis se disponível e não forçando memória
  let result: RateLimitResult;
  if (forceMemory) {
    result = await checkRateLimitMemory(opts);
  } else if (redis && redisInitialized) {
    result = await checkRateLimitRedis(opts, redis);
  } else if (process.env.NODE_ENV === "production") {
    // Sem Redis compartilhado não há como impor limite consistente entre instâncias.
    result = unavailableRateLimitResult(opts);
  } else {
    // Fallback local somente fora de produção.
    result = await checkRateLimitMemory(opts);
  }

  // Record rate limit hit in metrics
  if (!result.ok) {
    try {
      // Dynamic import to avoid circular dependencies
      const { recordRateLimitHit } = await import("@/lib/metrics");
      // Extract route name from key (format: route:ip:xxx:ua:xxx)
      const route = opts.key.split(":")[0] || "unknown";
      recordRateLimitHit(route, result.backend);
    } catch {
      // Metrics not available, ignore
    }
  }

  return result;
}

export function rateLimitHeaders(result: RateLimitResult): HeadersInit {
  const retryAfterSec = Math.max(0, Math.ceil((result.resetAt - Date.now()) / 1000));

  return {
    "Retry-After": String(retryAfterSec),
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(result.resetAt),
    "X-RateLimit-Backend": result.backend, // Útil para debug
  };
}

export function getClientIp(
  req: Request | { headers?: Headers | Record<string, string | string[] | undefined>; ip?: string | null },
): string {
  try {
    const anyReq = req as { headers?: Headers | Record<string, string | string[] | undefined>; ip?: string | null };
    const headers = anyReq.headers;

    if (typeof anyReq.ip === "string" && anyReq.ip.length > 0) {
      return anyReq.ip;
    }

    // Forwarded headers are untrusted unless the deployment explicitly names
    // a header that its edge proxy overwrites before forwarding the request.
    const trustedHeader = process.env.RATE_LIMIT_TRUSTED_IP_HEADER?.toLowerCase();
    if (trustedHeader === "x-forwarded-for" || trustedHeader === "x-real-ip") {
      const forwarded = headers instanceof Headers
        ? headers.get(trustedHeader)
        : headers && typeof headers === "object"
          ? headers[trustedHeader] ?? headers[trustedHeader.toUpperCase()]
          : undefined;
      if (typeof forwarded === "string" && forwarded.length > 0) {
        const normalizedIp = forwarded.trim();
        if (
          !normalizedIp.includes(",") &&
          normalizedIp.length <= 64 &&
          isIP(normalizedIp) !== 0
        ) return normalizedIp;
      }
    }
  } catch {
    // ignore
  }

  return "unknown";
}

export function getUserAgent(
  req: Request | { headers?: Headers | Record<string, string | string[] | undefined> },
): string {
  try {
    const { headers } = req as { headers?: Headers | Record<string, string | string[] | undefined> };
    if (headers instanceof Headers) {
      return headers.get("user-agent") ?? "unknown";
    }

    if (headers && typeof headers === "object") {
      const ua = headers["user-agent"] ?? headers["User-Agent"];
      if (typeof ua === "string") return ua;
    }

    return "unknown";
  } catch {
    return "unknown";
  }
}

export function buildRateLimitKey(route: CriticalRoute, req: Request | { headers?: Headers; ip?: string | null }, extra?: string): string {
  const ip = getClientIp(req);
  const suffix = extra ? `:${createHash("sha256").update(extra).digest("hex").slice(0, 24)}` : "";
  return `${route}:ip:${ip}${suffix}`;
}

import { Redis as UpstashRedis } from "@upstash/redis";
import IORedis from "ioredis";

export type RedisClient =
  | { kind: "upstash"; client: UpstashRedis }
  | { kind: "standard"; client: IORedis };

let cachedRedis: RedisClient | null | undefined;

/**
 * Shared Redis adapter. Local REDIS_URL takes priority so Docker Redis can be
 * used in development; deployed environments can keep using Upstash REST.
 */
export function getRedisClient(): RedisClient | null {
  if (cachedRedis !== undefined) return cachedRedis;

  const redisUrl = process.env.REDIS_URL?.trim();
  if (redisUrl) {
    try {
      const client = new IORedis(redisUrl, {
        lazyConnect: true,
        connectTimeout: 3_000,
        maxRetriesPerRequest: 1,
      });
      cachedRedis = { kind: "standard", client };
      return cachedRedis;
    } catch {
      cachedRedis = null;
      return null;
    }
  }

  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    try {
      cachedRedis = { kind: "upstash", client: UpstashRedis.fromEnv() };
      return cachedRedis;
    } catch {
      cachedRedis = null;
      return null;
    }
  }

  cachedRedis = null;
  return null;
}

function decodeRedisValue<T>(value: string | null): T | null {
  if (value === null) return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return value as T;
  }
}

export async function redisGet<T>(redis: RedisClient, key: string): Promise<T | null> {
  if (redis.kind === "upstash") return redis.client.get<T>(key);
  return decodeRedisValue<T>(await redis.client.get(key));
}

export async function redisSet(
  redis: RedisClient,
  key: string,
  value: string,
  expirationSeconds: number,
): Promise<void> {
  if (redis.kind === "upstash") {
    await redis.client.set(key, value, { ex: expirationSeconds });
    return;
  }
  await redis.client.set(key, value, "EX", expirationSeconds);
}

export async function redisIncr(redis: RedisClient, key: string): Promise<number> {
  return Number(await redis.client.incr(key));
}

export async function redisExpire(
  redis: RedisClient,
  key: string,
  seconds: number,
): Promise<number> {
  return Number(await redis.client.expire(key, seconds));
}

export async function redisIncrAndTtl(
  redis: RedisClient,
  key: string,
): Promise<[number, number]> {
  if (redis.kind === "upstash") {
    const pipeline = redis.client.pipeline();
    pipeline.incr(key);
    pipeline.ttl(key);
    const [count, ttl] = await pipeline.exec<[number, number]>();
    return [Number(count), Number(ttl)];
  }

  const results = await redis.client.pipeline().incr(key).ttl(key).exec();
  if (!results) throw new Error("Redis pipeline returned no results");
  for (const [error] of results) {
    if (error) throw error;
  }
  return [Number(results[0]?.[1]), Number(results[1]?.[1])];
}

const TASK_EXERCISES_CACHE_TTL_SECONDS = 300;

function getTaskExercisesCacheVersionKey(taskId: number): string {
  return `task-exercises:${taskId}:version`;
}

export function getTaskExercisesCacheKey(
  taskId: number,
  version: number,
  limit: number,
  skip: number
): string {
  return `task-exercises:${taskId}:v${version}:${limit}:${skip}`;
}

/** Returns null when Redis is unavailable so callers can safely skip caching. */
export async function getTaskExercisesCacheVersion(taskId: number): Promise<number | null> {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    const version = await redisGet<number>(redis, getTaskExercisesCacheVersionKey(taskId));
    if (version !== null) {
      await redisExpire(
        redis,
        getTaskExercisesCacheVersionKey(taskId),
        TASK_EXERCISES_CACHE_TTL_SECONDS * 2
      );
    }
    return version ?? 0;
  } catch {
    return null;
  }
}

export async function getFromCache<T>(key: string): Promise<T | null> {
  const redis = getRedisClient();
  if (!redis) return null;
  try {
    return await redisGet<T>(redis, key);
  } catch {
    return null;
  }
}

export async function setCache<T>(key: string, data: T): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    await redisSet(redis, key, JSON.stringify(data), TASK_EXERCISES_CACHE_TTL_SECONDS);
  } catch {
    // The cache is optional; the database remains the source of truth.
  }
}

/** Bump the task generation so cached pages from older writes become unreachable. */
export async function invalidateTaskExercisesCache(taskId: number): Promise<void> {
  const redis = getRedisClient();
  if (!redis) return;
  try {
    const versionKey = getTaskExercisesCacheVersionKey(taskId);
    await redisIncr(redis, versionKey);
    await redisExpire(redis, versionKey, TASK_EXERCISES_CACHE_TTL_SECONDS * 2);
  } catch {
    // The cache is optional; the database remains the source of truth.
  }
}


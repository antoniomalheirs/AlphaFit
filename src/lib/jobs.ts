const randomUUID = () => globalThis.crypto.randomUUID();

import { Prisma, type BackgroundJob } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { logError, logInfo } from "@/lib/logger";
import { startSpan } from "@/lib/telemetry";
import { cleanupRateLimitBuckets } from "@/lib/rateLimit";
import { processClientTaskDayGamificationReward } from "@/features/training-sessions/server/trainingSessionService";

/**
 * Prisma JSON input type.
 *
 * Prefer objects/arrays/numbers/strings/booleans.
 * If you need a JSON "null", pass `null` and we'll store it as `Prisma.JsonNull`.
 */
export type JobPayload = Prisma.InputJsonValue;

export type BackgroundJobInput = {
  type: string;
  payload?: JobPayload | null;
  runAt?: Date;
  maxAttempts?: number;
};

export async function enqueueJob({ type, payload, runAt, maxAttempts }: BackgroundJobInput) {
  const span = startSpan("jobs.enqueue", { type });
  try {
    await prisma.backgroundJob.create({
      data: {
        type,
        // Prisma não aceita `null` direto em JSON input.
        // Se o caller passar `null`, persistimos como JsonNull.
        payload: payload === null ? Prisma.JsonNull : payload,
        runAt: runAt ?? new Date(),
        maxAttempts,
      },
    });
    span.end("ok");
  } catch (error) {
    span.end("error", { message: (error as Error)?.message });
    logError("jobs.enqueue_failed", { type, message: (error as Error)?.message });
    throw error;
  }
}

export type LeaseResult = { jobs: BackgroundJob[]; workerId: string };

const DEFAULT_LOCK_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutos
const TERMINAL_JOB_CLEANUP_BATCH_SIZE = 500;
const TERMINAL_JOB_CLEANUP_MAX_BATCHES = 10;

export class JobLeaseLostError extends Error {
  constructor(jobId: string) {
    super("Job lease is no longer owned by this worker: " + jobId);
    this.name = "JobLeaseLostError";
  }
}

export async function recoverStuckJobs(lockTimeoutMs = DEFAULT_LOCK_TIMEOUT_MS) {
  const span = startSpan("jobs.recover_stuck", { lockTimeoutMs });
  const cutoff = new Date(Date.now() - lockTimeoutMs);

  try {
    const stuck = await prisma.backgroundJob.findMany({
      where: {
        status: "running",
        lockedAt: { lt: cutoff },
        deadLetteredAt: null,
      },
      take: 50,
    });

    let reclaimed = 0;
    let deadLettered = 0;

    for (const job of stuck) {
      const attempts = job.attempts + 1;
      const shouldDeadLetter = attempts >= job.maxAttempts;
      const leaseWhere = {
        id: job.id,
        status: "running",
        deadLetteredAt: null,
        lockedAt: job.lockedAt,
        lockedBy: job.lockedBy,
        attempts: job.attempts,
      };

      if (shouldDeadLetter) {
        const update = await prisma.backgroundJob.updateMany({
          where: leaseWhere,
          data: {
            status: "failed",
            attempts: { increment: 1 },
            lastError: "lock_timeout",
            deadLetteredAt: new Date(),
            deadLetterReason: "lock_timeout",
            lockedBy: null,
            lockedAt: null,
          },
        });
        if (update.count === 1) deadLettered += 1;
        continue;
      }

      const update = await prisma.backgroundJob.updateMany({
        where: leaseWhere,
        data: {
          status: "pending",
          attempts: { increment: 1 },
          lastError: "lock_timeout",
          runAt: new Date(),
          lockedBy: null,
          lockedAt: null,
        },
      });
      if (update.count === 1) reclaimed += 1;
    }

    span.end("ok", { inspected: stuck.length, reclaimed, deadLettered });
    return { inspected: stuck.length, reclaimed, deadLettered };
  } catch (error) {
    span.end("error", { message: (error as Error)?.message });
    logError("jobs.recover_failed", { message: (error as Error)?.message });
    return { inspected: 0, reclaimed: 0, deadLettered: 0 };
  }
}

/** Remove completed jobs after 30 days and dead-letter jobs after 90 days. */
export async function cleanupOldTerminalJobs(now = new Date()) {
  const policies = [
    { status: "completed", retentionDays: 30 },
    { status: "failed", retentionDays: 90 },
  ] as const;
  const results: Array<{ status: string; retentionDays: number; deleted: number; morePending: boolean }> = [];

  for (const policy of policies) {
    const cutoff = new Date(now.getTime() - policy.retentionDays * 24 * 60 * 60 * 1000);
    let deleted = 0;
    let batches = 0;

    while (batches < TERMINAL_JOB_CLEANUP_MAX_BATCHES) {
      const expired = await prisma.backgroundJob.findMany({
        where: { status: policy.status, updatedAt: { lt: cutoff } },
        orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
        select: { id: true },
        take: TERMINAL_JOB_CLEANUP_BATCH_SIZE,
      });
      if (expired.length === 0) break;

      const result = await prisma.backgroundJob.deleteMany({
        where: {
          id: { in: expired.map((job) => job.id) },
          status: policy.status,
          updatedAt: { lt: cutoff },
        },
      });
      deleted += result.count;
      batches += 1;
      if (expired.length < TERMINAL_JOB_CLEANUP_BATCH_SIZE) break;
    }

    const morePending = batches === TERMINAL_JOB_CLEANUP_MAX_BATCHES
      ? Boolean(await prisma.backgroundJob.findFirst({
          where: { status: policy.status, updatedAt: { lt: cutoff } },
          select: { id: true },
        }))
      : false;
    results.push({ status: policy.status, retentionDays: policy.retentionDays, deleted, morePending });
  }

  return results;
}

export async function leaseDueJobs(limit = 10, workerId = randomUUID()): Promise<LeaseResult> {
  const span = startSpan("jobs.lease", { limit, workerId });
  try {
    const candidates = await prisma.backgroundJob.findMany({
      where: { status: "pending", runAt: { lte: new Date() }, deadLetteredAt: null },
      orderBy: { runAt: "asc" },
      take: limit * 3, // lê um pouco mais para compensar corridas de lock
    });

    const leased: BackgroundJob[] = [];
    for (const job of candidates) {
      const lockedAt = new Date();
      const update = await prisma.backgroundJob.updateMany({
        where: {
          id: job.id,
          status: "pending",
          deadLetteredAt: null,
          runAt: { lte: new Date() },
          lockedBy: null,
        },
        data: { status: "running", lockedBy: workerId, lockedAt },
      });

      if (update.count === 1) {
        leased.push({ ...job, status: "running", lockedBy: workerId, lockedAt });
      }

      if (leased.length >= limit) break;
    }

    span.end("ok", { count: leased.length });
    return { jobs: leased, workerId };
  } catch (error) {
    span.end("error", { message: (error as Error)?.message });
    logError("jobs.lease_failed", { message: (error as Error)?.message });
    return { jobs: [], workerId };
  }
}

export async function completeJob(id: string, workerId: string) {
  const update = await prisma.backgroundJob.updateMany({
    where: { id, status: "running", lockedBy: workerId },
    data: { status: "completed", lockedBy: null, lockedAt: null },
  });
  if (update.count !== 1) {
    const current = await prisma.backgroundJob.findUnique({ where: { id }, select: { status: true } });
    // Some handlers commit their result and terminal job state atomically.
    if (current?.status === "completed") return;
    throw new JobLeaseLostError(id);
  }
}

export async function failJob(
  id: string,
  workerId: string,
  message?: string,
  retryDelayMs = 5 * 60 * 1000,
) {
  const job = await prisma.backgroundJob.findFirst({
    where: { id, status: "running", lockedBy: workerId },
  });
  if (!job) throw new JobLeaseLostError(id);

  const attempts = job.attempts + 1;
  const tooManyAttempts = attempts >= job.maxAttempts;

  if (tooManyAttempts) {
    const update = await prisma.backgroundJob.updateMany({
      where: { id, status: "running", lockedBy: workerId, attempts: job.attempts },
      data: {
        status: "failed",
        attempts,
        lastError: message,
        deadLetteredAt: new Date(),
        deadLetterReason: message ?? "max_attempts_exceeded",
        lockedBy: null,
        lockedAt: null,
      },
    });
    if (update.count !== 1) throw new JobLeaseLostError(id);
    return;
  }

  const update = await prisma.backgroundJob.updateMany({
    where: { id, status: "running", lockedBy: workerId, attempts: job.attempts },
    data: {
      status: "pending",
      attempts,
      lastError: message,
      runAt: new Date(Date.now() + retryDelayMs),
      lockedBy: null,
      lockedAt: null,
    },
  });
  if (update.count !== 1) throw new JobLeaseLostError(id);
}

export type JobHandler = (payload: JobPayload, jobId: string, workerId: string) => Promise<void>;

const handlers: Record<string, JobHandler> = {
  "sessions.cleanup": async () => {
    const span = startSpan("jobs.sessions.cleanup");
    try {
      const deleted = await prisma.session.deleteMany({
        where: { expires: { lt: new Date() } },
      });
      span.end("ok", { deleted: deleted.count });
    } catch (error) {
      span.end("error", { message: (error as Error)?.message });
      logError("jobs.sessions.cleanup_failed", { message: (error as Error)?.message });
      throw error;
    }
  },
  "rate_limit.cleanup": async () => {
    const span = startSpan("jobs.rate_limit.cleanup");
    const result = await cleanupRateLimitBuckets();
    span.end("ok", { backend: result.backend, removed: result.removed, memoryRemoved: result.memoryRemoved });
  },
  "client-task.day-reward": async (_payload, jobId, workerId) => {
    await processClientTaskDayGamificationReward(jobId, workerId);
  },
};

export async function runDueJobsOnce(limit = 10) {
  const workerId = randomUUID();
  const span = startSpan("jobs.runner.cycle", { limit, workerId });
  await recoverStuckJobs();
  const { jobs } = await leaseDueJobs(limit, workerId);

  for (const job of jobs) {
    const handler = handlers[job.type];
    if (!handler) {
      logError("jobs.handler_missing", { type: job.type });
      try {
        await failJob(job.id, workerId, "handler_missing");
      } catch (error) {
        logError("jobs.lease_transition_failed", {
          jobId: job.id,
          workerId,
          message: (error as Error)?.message,
        });
      }
      continue;
    }

    try {
      await handler((job.payload as JobPayload) ?? null, job.id, workerId);
      await completeJob(job.id, workerId);
    } catch (error) {
      const message = (error as Error)?.message;
      logError("jobs.handler_error", { type: job.type, workerId, message });
      try {
        await failJob(job.id, workerId, message);
      } catch (transitionError) {
        logError("jobs.lease_transition_failed", {
          jobId: job.id,
          workerId,
          message: (transitionError as Error)?.message,
        });
      }
    }
  }

  span.end("ok", { processed: jobs.length });

  return { processed: jobs.length, workerId };
}

export function registerJobHandler(type: string, handler: JobHandler) {
  handlers[type] = handler;
  logInfo("jobs.handler_registered", { type });
}

type MaintenanceResult = {
  type: string;
  scheduled: boolean;
  nextRun: Date;
};

async function ensureJobScheduled(
  type: string,
  intervalMs: number,
  runAfterMs: number,
  payload?: JobPayload,
): Promise<MaintenanceResult> {
  const now = Date.now();
  const threshold = new Date(now - intervalMs / 2);

  const existing = await prisma.backgroundJob.findFirst({
    where: {
      type,
      deadLetteredAt: null,
      status: { in: ["pending", "running"] },
      runAt: { gte: threshold },
    },
    orderBy: { runAt: "asc" },
    select: { runAt: true },
  });

  if (existing?.runAt) {
    return { type, scheduled: false, nextRun: existing.runAt };
  }

  const runAt = new Date(now + runAfterMs);
  await enqueueJob({ type, payload, runAt });
  return { type, scheduled: true, nextRun: runAt };
}

/**
 * Enfileira tarefas de manutenção recorrentes se não houver job recente para cada tipo.
 */
export async function ensureMaintenanceJobs() {
  const span = startSpan("jobs.ensure_maintenance");
  try {
    const [sessions, rateLimit] = await Promise.all([
      ensureJobScheduled("sessions.cleanup", 24 * 60 * 60 * 1000, 60 * 1000), // diariamente
      ensureJobScheduled("rate_limit.cleanup", 60 * 60 * 1000, 30 * 1000), // a cada hora
    ]);

    span.end("ok", { sessions: sessions.scheduled, rateLimit: rateLimit.scheduled });
    return { sessions, rateLimit };
  } catch (error) {
    span.end("error", { message: (error as Error)?.message });
    logError("jobs.ensure_maintenance_failed", { message: (error as Error)?.message });
    return { error: (error as Error)?.message };
  }
}

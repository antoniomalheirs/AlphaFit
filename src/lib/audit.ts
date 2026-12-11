import type { Role } from "@/features/auth/roles";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { logError } from "@/lib/logger";

export type AuditPayload = {
  action: string;
  actorId?: string | null;
  actorRole?: Role | null;
  /**
   * Classificação do alvo do evento (ex: USER, CLIENT_TASK, SYSTEM).
   * Opcional para manter compatibilidade durante a padronização.
   */
  targetType?: string;
  targetId?: string | number | null;
  requestId?: string;
  ip?: string | null;
  userAgent?: string | null;
  metadata?: Prisma.InputJsonValue;
};

export async function recordAuditLog(payload: AuditPayload): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action: payload.action,
        actorId: payload.actorId ?? undefined,
        actorRole: payload.actorRole ?? undefined,
        targetType: payload.targetType ?? "SYSTEM",
        targetId: payload.targetId != null ? String(payload.targetId) : undefined,
        requestId: payload.requestId,
        ip: payload.ip ?? undefined,
        userAgent: payload.userAgent ?? undefined,
        metadata: (payload.metadata ?? undefined) as Prisma.InputJsonValue | undefined,
      },
    });
  } catch (error) {
    logError("audit.write_failed", {
      action: payload.action,
      targetType: payload.targetType,
      targetId: payload.targetId,
      message: (error as Error)?.message,
    });
  }
}

const AUDIT_LOG_RETENTION_DAYS = 365;
const AUDIT_LOG_CLEANUP_BATCH_SIZE = 500;
const AUDIT_LOG_CLEANUP_MAX_BATCHES = 10;

/**
 * Retains security/audit events for one year and deletes them in bounded
 * batches so scheduled cleanup cannot issue one unbounded delete.
 */
export async function cleanupOldAuditLogs(now = new Date()) {
  const cutoff = new Date(now.getTime() - AUDIT_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
  let deleted = 0;
  let batches = 0;

  while (batches < AUDIT_LOG_CLEANUP_MAX_BATCHES) {
    const oldRows = await prisma.auditLog.findMany({
      where: { createdAt: { lt: cutoff } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true },
      take: AUDIT_LOG_CLEANUP_BATCH_SIZE,
    });
    if (oldRows.length === 0) break;

    const result = await prisma.auditLog.deleteMany({
      where: { id: { in: oldRows.map((row) => row.id) }, createdAt: { lt: cutoff } },
    });
    deleted += result.count;
    batches += 1;
    if (oldRows.length < AUDIT_LOG_CLEANUP_BATCH_SIZE) break;
  }

  const morePending = batches === AUDIT_LOG_CLEANUP_MAX_BATCHES
    ? Boolean(await prisma.auditLog.findFirst({
        where: { createdAt: { lt: cutoff } },
        select: { id: true },
      }))
    : false;

  return {
    deleted,
    retentionDays: AUDIT_LOG_RETENTION_DAYS,
    morePending,
  };
}

// Backwards-compatible alias used by API routes during the padronização sweep.
export const logAudit = recordAuditLog;

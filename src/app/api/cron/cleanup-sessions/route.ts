import { NextRequest } from "next/server";
import { runJob } from "@/lib/cron-utils";
import { prisma } from "@/lib/prisma";
import { cleanupOldSessions } from "@/lib/sessionManager";
import { logInfo } from "@/lib/logger";
import { apiHandler } from "@/lib/api-handler";
import { cleanupOldAuditLogs } from "@/lib/audit";
import { cleanupOldTerminalJobs } from "@/lib/jobs";

async function GET_impl(req: NextRequest) {
    return runJob(req, "cleanup-sessions", async () => {
        const now = new Date();
        const [expiredAuthSessions, oldUserSessions, oldStripeEvents, oldAuditLogs, oldJobs] = await Promise.all([
            prisma.session.deleteMany({ where: { expires: { lt: now } } }),
            cleanupOldSessions(30),
            prisma.stripeWebhookEvent.deleteMany({
                where: { processedAt: { lt: new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000) } },
            }),
            cleanupOldAuditLogs(now),
            cleanupOldTerminalJobs(now),
        ]);
        logInfo("cleanup_sessions.deleted", {
            authSessions: expiredAuthSessions.count,
            userSessions: oldUserSessions,
            stripeEvents: oldStripeEvents.count,
            auditLogs: oldAuditLogs.deleted,
            auditLogRetentionDays: oldAuditLogs.retentionDays,
            auditLogCleanupPending: oldAuditLogs.morePending,
            terminalJobs: oldJobs,
        });
    });
}

export const GET = apiHandler(GET_impl);

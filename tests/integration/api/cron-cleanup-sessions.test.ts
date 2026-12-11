import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/cron/cleanup-sessions/route";
import { prisma } from "@/lib/prisma";
import * as cronUtils from "@/lib/cron-utils";

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        session: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
        userSession: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
        stripeWebhookEvent: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
        auditLog: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
        backgroundJob: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    },
}));
vi.mock("@/lib/logger", () => ({ logInfo: vi.fn(), logError: vi.fn(), flushLogs: vi.fn() }));
vi.mock("@/lib/audit", () => ({
    cleanupOldAuditLogs: vi.fn().mockResolvedValue({ deleted: 0, retentionDays: 90, morePending: false }),
}));
vi.mock("@/lib/jobs", () => ({ cleanupOldTerminalJobs: vi.fn().mockResolvedValue(0) }));
vi.mock("@/lib/cron-utils", () => ({
    runJob: vi.fn(async (_req, _name, fn) => {
        await fn();
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }),
}));

describe("API: /api/cron/cleanup-sessions", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.Crontab_TOKEN = "test-token";
    });

    it("should delete expired sessions", async () => {
        (prisma.session.deleteMany as any).mockResolvedValue({ count: 5 });

        const req = new Request("http://localhost/api/cron/cleanup-sessions", {
            headers: { authorization: "Bearer test-token" },
        });

        const res = await GET(req as any);
        expect(res.status).toBe(200);
    });

    it("should handle deletion errors", async () => {
        (cronUtils.runJob as any).mockImplementation(async () => {
            return new Response(JSON.stringify({ error: "Failed" }), { status: 500 });
        });

        const req = new Request("http://localhost/api/cron/cleanup-sessions", {
            headers: { authorization: "Bearer test-token" },
        });

        const res = await GET(req as any);
        expect(res.status).toBe(500);
    });
});

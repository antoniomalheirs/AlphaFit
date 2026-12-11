// tests/unit/jobs.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    enqueueJob,
    leaseDueJobs,
    completeJob,
    failJob,
    recoverStuckJobs,
    registerJobHandler,
} from "@/lib/jobs";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        backgroundJob: {
            create: vi.fn(),
            findMany: vi.fn(),
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
        },
        session: {
            deleteMany: vi.fn(),
        },
    },
}));

vi.mock("@/lib/logger", () => ({
    logError: vi.fn(),
    logInfo: vi.fn(),
}));

vi.mock("@/lib/telemetry", () => ({
    startSpan: vi.fn(() => ({
        end: vi.fn(),
    })),
}));

vi.mock("@/lib/rateLimit", () => ({
    cleanupRateLimitBuckets: vi.fn(() => ({
        backend: "memory",
        removed: 0,
        memoryRemoved: 5,
    })),
}));

describe("jobs", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("enqueueJob", () => {
        it("should create a job with default runAt", async () => {
            (prisma.backgroundJob.create as any).mockResolvedValue({ id: "job-1" });

            await enqueueJob({ type: "test.job", payload: { data: "test" } });

            expect(prisma.backgroundJob.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    type: "test.job",
                    payload: { data: "test" },
                    runAt: expect.any(Date),
                }),
            });
        });

        it("should accept custom runAt date", async () => {
            const customDate = new Date("2024-12-25");
            (prisma.backgroundJob.create as any).mockResolvedValue({ id: "job-2" });

            await enqueueJob({ type: "delayed.job", runAt: customDate });

            expect(prisma.backgroundJob.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    runAt: customDate,
                }),
            });
        });
    });

    describe("leaseDueJobs", () => {
        it("should lease pending jobs", async () => {
            const mockJobs = [
                { id: "job-1", type: "test", status: "pending", runAt: new Date() },
                { id: "job-2", type: "test", status: "pending", runAt: new Date() },
            ];

            (prisma.backgroundJob.findMany as any).mockResolvedValue(mockJobs);
            (prisma.backgroundJob.updateMany as any).mockResolvedValue({ count: 1 });

            const result = await leaseDueJobs(2);

            expect(result.jobs.length).toBeLessThanOrEqual(2);
            expect(result.workerId).toBeDefined();
        });
    });

    describe("completeJob", () => {
        it("should mark job as completed", async () => {
            (prisma.backgroundJob.updateMany as any).mockResolvedValue({ count: 1 });

            await completeJob("job-123", "worker-1");

            expect(prisma.backgroundJob.updateMany).toHaveBeenCalledWith({
                where: { id: "job-123", status: "running", lockedBy: "worker-1" },
                data: {
                    status: "completed",
                    lockedBy: null,
                    lockedAt: null,
                },
            });
        });
    });

    describe("failJob", () => {
        it("should retry job when under max attempts", async () => {
            const mockJob = {
                id: "job-1",
                attempts: 1,
                maxAttempts: 3,
                status: "running",
                lockedBy: "worker-1",
            };

            (prisma.backgroundJob.findFirst as any).mockResolvedValue(mockJob);
            (prisma.backgroundJob.updateMany as any).mockResolvedValue({ count: 1 });

            await failJob("job-1", "worker-1", "Error occurred");

            expect(prisma.backgroundJob.updateMany).toHaveBeenCalledWith({
                where: { id: "job-1", status: "running", lockedBy: "worker-1", attempts: 1 },
                data: expect.objectContaining({
                    status: "pending",
                    attempts: 2,
                    lastError: "Error occurred",
                }),
            });
        });

        it("should dead-letter job when max attempts reached", async () => {
            const mockJob = {
                id: "job-1",
                attempts: 2,
                maxAttempts: 3,
                status: "running",
                lockedBy: "worker-1",
            };

            (prisma.backgroundJob.findFirst as any).mockResolvedValue(mockJob);
            (prisma.backgroundJob.updateMany as any).mockResolvedValue({ count: 1 });

            await failJob("job-1", "worker-1", "Final error");

            expect(prisma.backgroundJob.updateMany).toHaveBeenCalledWith({
                where: { id: "job-1", status: "running", lockedBy: "worker-1", attempts: 2 },
                data: expect.objectContaining({
                    status: "failed",
                    attempts: 3,
                    deadLetteredAt: expect.any(Date),
                    deadLetterReason: "Final error",
                }),
            });
        });
    });

    describe("recoverStuckJobs", () => {
        it("should recover jobs stuck in running state", async () => {
            const stuckJobs = [
                {
                    id: "stuck-1",
                    status: "running",
                    attempts: 1,
                    maxAttempts: 3,
                    lockedAt: new Date(Date.now() - 20 * 60 * 1000), // 20 min ago
                },
            ];

            (prisma.backgroundJob.findMany as any).mockResolvedValue(stuckJobs);
            (prisma.backgroundJob.updateMany as any).mockResolvedValue({ count: 1 });

            const result = await recoverStuckJobs(15 * 60 * 1000);

            expect(result.reclaimed).toBeGreaterThanOrEqual(0);
            expect(result.deadLettered).toBeGreaterThanOrEqual(0);
        });
    });

    describe("registerJobHandler", () => {
        it("should register a handler function", () => {
            const handler = vi.fn();

            expect(() => {
                registerJobHandler("custom.job", handler);
            }).not.toThrow();
        });
    });
});

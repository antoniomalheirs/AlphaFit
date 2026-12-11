
import dotenv from "dotenv";
import { vi } from "vitest";
import "@testing-library/jest-dom/vitest";

dotenv.config({ path: ".env.test" });
process.env.TZ = "UTC";

// Global mock for @/lib/prisma to ensure prismaBase is always available
// This resolves "No prismaBase export is defined" errors across all test files
vi.mock("@/lib/prisma", async (importOriginal) => {
    const original = await importOriginal() as any;

    // Create a mock that includes prismaBase pointing to same mock as prisma
    const mockPrismaClient = {
        user: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            upsert: vi.fn(),
            count: vi.fn(),
        },
        client: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            count: vi.fn(),
        },
        todo: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        clientTask: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            groupBy: vi.fn().mockResolvedValue([]),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            count: vi.fn(),
        },
        clientTaskExercise: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            updateMany: vi.fn(),
        },
        exerciseTemplate: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        feedbackThread: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        feedbackMessage: {
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        clientAssessment: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        auditLog: {
            create: vi.fn(),
        },
        backgroundJob: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            findFirst: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
            delete: vi.fn(),
        },
        session: {
            deleteMany: vi.fn(),
        },
        userSession: {
            findFirst: vi.fn(),
            deleteMany: vi.fn(),
            updateMany: vi.fn(),
        },
        stripeWebhookEvent: {
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
        },
        sessionGamificationReward: {
            create: vi.fn(),
            findUnique: vi.fn(),
        },
        passwordResetToken: {
            findUnique: vi.fn(),
            create: vi.fn(),
            delete: vi.fn(),
            deleteMany: vi.fn(),
        },
        verificationToken: {
            findUnique: vi.fn(),
            create: vi.fn(),
            delete: vi.fn(),
        },
        $queryRaw: vi.fn().mockResolvedValue([{ id: 1 }]),
        $transaction: vi.fn((callback) => {
            if (typeof callback === 'function') {
                return callback(mockPrismaClient);
            }
            return Promise.all(callback);
        }),
        $connect: vi.fn(),
        $disconnect: vi.fn(),
    };

    return {
        ...original,
        prisma: mockPrismaClient,
        prismaBase: mockPrismaClient,
        getPrismaClient: () => mockPrismaClient,
        withFallback: async <T>(accelerateQuery: () => Promise<T>) => accelerateQuery(),
        activateDirectFallback: vi.fn(),
        deactivateDirectFallback: vi.fn(),
        isFallbackActive: () => false,
        handlePrismaError: vi.fn((error: unknown) => { throw error; }),
        CACHE_STRATEGIES: original?.CACHE_STRATEGIES ?? {
            PUBLIC_DATA: { ttl: 60, swr: 30 },
            USER_SESSION: { ttl: 15 },
            FREQUENT_LIST: { swr: 10 },
            NO_CACHE: undefined,
        },
    };
});

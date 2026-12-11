import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/cron/cleanup/route";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        user: { findMany: vi.fn() },
        exerciseTemplate: { findMany: vi.fn() },
    },
}));

vi.mock("uploadthing/server", () => {
    return {
        UTApi: class MockUTApi {
            listFiles() { return Promise.resolve({ files: [] }); }
            deleteFiles() { return Promise.resolve(undefined); }
        },
    };
});

describe("API: /api/cron/cleanup", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        process.env.Crontab_TOKEN = "test-token";
    });

    it("should return 401 if no token provided", async () => {
        const req = new Request("http://localhost/api/cron/cleanup");
        const res = await GET(req);
        expect(res.status).toBe(401);
    });

    it("should return 401 if wrong token", async () => {
        const req = new Request("http://localhost/api/cron/cleanup", {
            headers: { authorization: "Bearer wrong-token" },
        });
        const res = await GET(req);
        expect(res.status).toBe(401);
    });

    it("should cleanup orphan files", async () => {
        (prisma.user.findMany as any).mockResolvedValue([]);
        (prisma.exerciseTemplate.findMany as any).mockResolvedValue([]);

        const req = new Request("http://localhost/api/cron/cleanup", {
            headers: { authorization: "Bearer test-token" },
        });
        const res = await GET(req);
        expect(res.status).toBe(200);
    });
});

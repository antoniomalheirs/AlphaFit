import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET, PUT } from "@/app/api/me/route";
import { prisma } from "@/lib/prisma";
import * as authz from "@/lib/authz";

// Mocks
vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        user: {
            findUnique: vi.fn(),
            update: vi.fn(),
        },
    };
    return {
        CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
        prisma: mockPrisma,
        prismaBase: mockPrisma,
    };
});
vi.mock("@/lib/authz");

describe("API: /api/me", () => {
    const mockUser = { id: "user-1", email: "user@example.com", role: "CLIENT" };

    beforeEach(() => {
        vi.clearAllMocks();
        (authz.requireUser as any).mockResolvedValue({ user: mockUser });
        (prisma.user.findUnique as any).mockResolvedValue({
            id: "user-1",
            email: "user@example.com",
            name: "Test User",
            image: null,
            emailVerified: null,
        });
    });

    describe("GET", () => {
        it("should return current user", async () => {
            const req = new Request("http://localhost/api/me");
            const res = await GET(req as any);

            expect(res.status).toBe(200);
            const json = await res.json();
            expect(json.data.id).toBe("user-1");
            expect(json.data.email).toBe("user@example.com");
        });
    });

    describe("PUT", () => {
        it("should update user name", async () => {
            (prisma.user.update as any).mockResolvedValue({
                id: "user-1",
                name: "Updated Name",
                email: "user@example.com",
            });

            const req = new Request("http://localhost/api/me", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ name: "Updated Name" }),
            });

            const res = await PUT(req as any);
            expect(res.status).toBe(200);

            const json = await res.json();
            expect(json.data.name).toBe("Updated Name");

            expect(prisma.user.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: { id: "user-1" },
                    data: expect.objectContaining({ name: "Updated Name" }),
                })
            );
        });

        it("should update user image to null (clear)", async () => {
            (prisma.user.update as any).mockResolvedValue({
                id: "user-1",
                image: null,
            });

            const req = new Request("http://localhost/api/me", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ image: null }),
            });

            const res = await PUT(req as any);
            expect(res.status).toBe(200);

            expect(prisma.user.update).toHaveBeenCalledWith(
                expect.objectContaining({
                    data: expect.objectContaining({ image: null }),
                })
            );
        });
    });
});

// tests/unit/services/clientPortalService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { getClientUserWithClients } from "@/features/clients/server/clientService";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        user: {
            findUnique: vi.fn(),
        },
    },
}));

describe("clientPortalService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("getClientUserWithClients", () => {
        it("should return user with clients", async () => {
            const mockUser = {
                id: "user-123",
                email: "client@test.com",
                name: "Client User",
                role: "CLIENT",
                clients: [
                    { id: 1, name: "Client 1", ownerId: "provider-1" },
                    { id: 2, name: "Client 2", ownerId: "provider-1" },
                ],
            };

            (prisma.user.findUnique as any).mockResolvedValue(mockUser);

            const result = await getClientUserWithClients("user-123");

            expect(prisma.user.findUnique).toHaveBeenCalledWith({
                where: { id: "user-123" },
                select: expect.objectContaining({ clients: expect.any(Object) }),
            });

            expect(result).toEqual(mockUser);
            expect(result?.clients).toHaveLength(2);
        });

        it("should return null when user not found", async () => {
            (prisma.user.findUnique as any).mockResolvedValue(null);

            const result = await getClientUserWithClients("nonexistent");

            expect(result).toBeNull();
        });

        it("should include clients relation", async () => {
            (prisma.user.findUnique as any).mockResolvedValue({});

            await getClientUserWithClients("user-123");

            expect(prisma.user.findUnique).toHaveBeenCalledWith(
                expect.objectContaining({
                    select: expect.objectContaining({ clients: expect.any(Object) }),
                })
            );
        });

        it("should handle user with no clients", async () => {
            const mockUser = {
                id: "user-123",
                email: "new@test.com",
                clients: [],
            };

            (prisma.user.findUnique as any).mockResolvedValue(mockUser);

            const result = await getClientUserWithClients("user-123");

            expect(result?.clients).toEqual([]);
        });
    });
});

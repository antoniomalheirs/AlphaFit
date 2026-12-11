// tests/unit/services/clientService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    listClientsWithStatsForOwner,
    createClientWithOptionalLogin,
    updateClientWithLoginSync,
    deleteClientAndAuthUser,
    type CreateClientInput,
    type UpdateClientInput
} from "@/features/clients/server/clientService";
import { prisma } from "@/lib/prisma";

// Mock Prisma
vi.mock("@/lib/prisma", () => {
    const mockPrisma = {
        client: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
            count: vi.fn(),
        },
        clientTask: { groupBy: vi.fn().mockResolvedValue([]) },
        user: {
            findUnique: vi.fn(),
            upsert: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
        $transaction: vi.fn(),
    };
    return {
        prisma: mockPrisma,
        prismaBase: mockPrisma, // Same mock for both exports
        CACHE_STRATEGIES: {
            PUBLIC_DATA: { ttl: 60, swr: 30 },
            USER_SESSION: { ttl: 15 },
            FREQUENT_LIST: { swr: 10 },
            NO_CACHE: undefined,
        },
    };
});

describe("clientService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("listClientsWithStatsForOwner", () => {
        it("should list clients without stats when withTaskStats=false", async () => {
            const mockClients = [
                {
                    id: 1,
                    name: "Cliente 1",
                    email: "cliente1@test.com",
                    ownerId: "owner-123",
                    active: true,
                    authUser: { image: "https://avatar.url" },
                },
            ];

            (prisma.client.findMany as any).mockResolvedValue(mockClients);

            const result = await listClientsWithStatsForOwner({
                ownerId: "owner-123",
                withTaskStats: false,
            });

            expect(result).toHaveLength(1);
            expect(result[0].avatarUrl).toBe("https://avatar.url");
            expect(result[0].taskStats).toEqual({ total: 0, done: 0, setsTotal: 0, setsDone: 0 });
            expect(prisma.client.findMany).toHaveBeenCalledWith({
                where: { ownerId: "owner-123" },
                orderBy: [{ createdAt: "desc" }, { id: "desc" }],
                take: undefined,
                select: expect.objectContaining({
                    authUser: expect.any(Object),
                    tasks: undefined,
                }),
                cacheStrategy: { swr: 10 }, // Accelerate cache
            });
        });

        it("should list clients WITH stats when withTaskStats=true", async () => {
            const mockClients = [
                {
                    id: 1,
                    name: "Cliente 1",
                    ownerId: "owner-123",
                    active: true,
                    authUser: { image: null },
                    tasks: [
                        { id: 1, done: true, daysOfWeek: [], exercises: [] },
                        { id: 2, done: false, daysOfWeek: [], exercises: [] },
                    ],
                },
            ];

            (prisma.client.findMany as any).mockResolvedValue(mockClients);
            (prisma.clientTask.groupBy as any).mockResolvedValue([
                { clientId: 1, done: true, _count: { _all: 1 } },
                { clientId: 1, done: false, _count: { _all: 1 } },
            ]);

            const result = await listClientsWithStatsForOwner({
                ownerId: "owner-123",
                withTaskStats: true,
            });

            expect(result).toHaveLength(1);
            expect(result[0].taskStats.total).toBe(2);
            expect(result[0].taskStats.done).toBe(1);
        });

        it("should filter by search query", async () => {
            (prisma.client.findMany as any).mockResolvedValue([]);

            await listClientsWithStatsForOwner({
                ownerId: "owner-123",
                q: "João",
                withTaskStats: false,
            });

            expect(prisma.client.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        OR: expect.arrayContaining([
                            { name: { contains: "João" } },
                            { email: { contains: "João" } },
                            { phone: { contains: "João" } },
                        ]),
                    }),
                })
            );
        });

        it("should filter by activeOnly", async () => {
            (prisma.client.findMany as any).mockResolvedValue([]);

            await listClientsWithStatsForOwner({
                ownerId: "owner-123",
                activeOnly: true,
                withTaskStats: false,
            });

            expect(prisma.client.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    where: expect.objectContaining({
                        active: true,
                    }),
                })
            );
        });

        it("should respect limit parameter", async () => {
            (prisma.client.findMany as any).mockResolvedValue([]);

            await listClientsWithStatsForOwner({
                ownerId: "owner-123",
                limit: 5,
                withTaskStats: false,
            });

            expect(prisma.client.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    take: 5,
                })
            );
        });

        it("should calculate sets progress correctly for today", async () => {
            const today = new Date();
            const dayKey = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"][today.getDay()];

            const mockClients = [
                {
                    id: 1,
                    name: "Cliente 1",
                    ownerId: "owner-123",
                    authUser: null,
                    tasks: [
                        {
                            id: 1,
                            done: false,
                            daysOfWeek: [dayKey], // Active today
                            exercises: [
                                {
                                    sets: 3,
                                    setsProgress: {
                                        [dayKey]: [true, false, true], // 2 done
                                    },
                                },
                            ],
                        },
                    ],
                },
            ];

            (prisma.client.findMany as any).mockResolvedValue(mockClients);

            const result = await listClientsWithStatsForOwner({
                ownerId: "owner-123",
                withTaskStats: true,
            });

            expect(result[0].taskStats.setsTotal).toBe(3);
            expect(result[0].taskStats.setsDone).toBe(2);
        });
    });

    describe("createClientWithOptionalLogin", () => {
        it("should create client without login when no email is provided", async () => {
            (prisma.user.findUnique as any).mockResolvedValue({ isPro: true });
            (prisma.client.create as any).mockResolvedValue({ id: 1, name: "Teste Cliente" });

            const input: CreateClientInput = {
                ownerId: "owner-123",
                name: "Teste Cliente",
            };

            const result = await createClientWithOptionalLogin(input);

            expect(result.id).toBe(1);
            expect(prisma.client.create).toHaveBeenCalledWith({
                data: {
                    ownerId: "owner-123",
                    name: "Teste Cliente",
                    email: null,
                    phone: null,
                    notes: null,
                },
            });
            expect(prisma.user.upsert).not.toHaveBeenCalled();
        });

        it("should treat email as contact information and leave account creation to the invite flow", async () => {
            (prisma.user.findUnique as any).mockResolvedValue({ isPro: true });
            (prisma.client.create as any).mockResolvedValue({ id: 1, name: "Teste", email: "test@test.com" });

            const input: CreateClientInput = {
                ownerId: "owner-123",
                name: "Teste",
                email: "test@test.com",
            };

            await createClientWithOptionalLogin(input);

            expect(prisma.client.create).toHaveBeenCalledWith({
                data: {
                    ownerId: "owner-123",
                    name: "Teste",
                    email: "test@test.com",
                    phone: null,
                    notes: null,
                },
            });
            expect(prisma.user.upsert).not.toHaveBeenCalled();
        });

        it("should enforce FREE plan limit (3 clients)", async () => {
            (prisma.user.findUnique as any).mockResolvedValue({ isPro: false });
            (prisma.client.count as any).mockResolvedValue(3);

            const input: CreateClientInput = {
                ownerId: "owner-123",
                name: "4th Client",
            };

            await expect(createClientWithOptionalLogin(input)).rejects.toThrow(
                "Limite de clientes atingido (3)"
            );
        });

        it("should allow unlimited clients for PRO users", async () => {
            (prisma.user.findUnique as any).mockResolvedValue({ isPro: true });
            (prisma.client.create as any).mockResolvedValue({ id: 100, name: "Client 100" });

            const input: CreateClientInput = {
                ownerId: "owner-123",
                name: "Client 100",
            };

            const result = await createClientWithOptionalLogin(input);

            expect(result.id).toBe(100);
            expect(prisma.client.count).not.toHaveBeenCalled();
        });

        it("should trim whitespace from inputs", async () => {
            (prisma.user.findUnique as any).mockResolvedValue({ isPro: true });
            (prisma.client.create as any).mockResolvedValue({ id: 1 });

            const input: CreateClientInput = {
                ownerId: "owner-123",
                name: "  Teste  ",
                email: "  test@test.com  ",
                phone: "  1234567890  ",
                notes: "  Some notes  ",
            };

            await createClientWithOptionalLogin(input);

            expect(prisma.client.create).toHaveBeenCalledWith({
                data: {
                    ownerId: "owner-123",
                    name: "Teste",
                    email: "test@test.com",
                    phone: "1234567890",
                    notes: "Some notes",
                },
            });
        });
    });

    describe("updateClientWithLoginSync", () => {
        it("should update only provided fields (PATCH)", async () => {
            (prisma.client.update as any).mockResolvedValue({
                id: 1, name: "Updated Name", email: null, phone: null, notes: null,
                active: true, ownerId: "owner-123", authUserId: null, authUser: null,
            });

            const input: UpdateClientInput = {
                id: 1,
                name: "Updated Name",
            };

            const result = await updateClientWithLoginSync(input);

            expect(result.name).toBe("Updated Name");
            expect(prisma.client.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: { name: "Updated Name" },
                select: expect.any(Object),
            });
        });

        it("should throw error if name is invalid", async () => {
            const input: UpdateClientInput = {
                id: 1,
                name: "   ",
            };

            await expect(updateClientWithLoginSync(input)).rejects.toThrow("Nome inválido");
        });

        it("should throw error if no fields to update", async () => {
            const input: UpdateClientInput = {
                id: 1,
            };

            await expect(updateClientWithLoginSync(input)).rejects.toThrow(
                "Nenhum campo válido para atualizar"
            );
        });

        it("should update contact email without changing the linked login account", async () => {
            (prisma.client.update as any).mockResolvedValue({
                id: 1, name: "Test", email: "newemail@test.com", authUserId: "user-123",
                ownerId: "owner-123", phone: null, notes: null, active: true, authUser: null,
            });

            const input: UpdateClientInput = {
                id: 1,
                email: "newemail@test.com",
            };

            await updateClientWithLoginSync(input);

            expect(prisma.user.update).not.toHaveBeenCalled();
            expect(prisma.user.upsert).not.toHaveBeenCalled();
        });

        it("should ignore a legacy password field and never change linked credentials", async () => {
            (prisma.client.update as any).mockResolvedValue({
                id: 1, name: "Test", email: "test@test.com", authUserId: "user-123",
                ownerId: "owner-123", phone: null, notes: null, active: true, authUser: null,
            });

            const input = {
                id: 1,
                email: "test@test.com",
                password: "newpassword123",
            } as UpdateClientInput & { password: string };

            await updateClientWithLoginSync(input);

            expect(prisma.client.update).toHaveBeenCalledWith(expect.objectContaining({
                data: { email: "test@test.com" },
            }));
            expect(prisma.user.update).not.toHaveBeenCalled();
            expect(prisma.user.upsert).not.toHaveBeenCalled();
        });

        it("should not create or link an auth account when a legacy password is supplied", async () => {
            (prisma.client.update as any).mockResolvedValue({
                id: 1, name: "Test", email: "test@test.com", authUserId: null,
                ownerId: "owner-123", phone: null, notes: null, active: true, authUser: null,
            });

            const input = {
                id: 1,
                email: "test@test.com",
                password: "password123",
            } as UpdateClientInput & { password: string };

            await updateClientWithLoginSync(input);

            expect(prisma.user.upsert).not.toHaveBeenCalled();
            expect(prisma.client.update).toHaveBeenCalledTimes(1);
        });
    });

    describe("deleteClientAndAuthUser", () => {
        it("should delete client and authUser in transaction", async () => {
            (prisma.client.findUnique as any).mockResolvedValue({
                authUserId: "user-123",
            });

            const mockTx = {
                client: { delete: vi.fn() },
                user: { delete: vi.fn() },
            };

            (prisma.$transaction as any).mockImplementation(async (callback: (tx: typeof mockTx) => Promise<void>) => {
                return callback(mockTx);
            });

            await deleteClientAndAuthUser(1);

            expect(prisma.$transaction).toHaveBeenCalled();
            expect(mockTx.client.delete).toHaveBeenCalledWith({ where: { id: 1 } });
            expect(mockTx.user.delete).toHaveBeenCalledWith({ where: { id: "user-123" } });
        });

        it("should delete only client if no authUser", async () => {
            (prisma.client.findUnique as any).mockResolvedValue({ authUserId: null });

            const mockTx = {
                client: { delete: vi.fn() },
                user: { delete: vi.fn() },
            };

            (prisma.$transaction as any).mockImplementation(async (callback: (tx: typeof mockTx) => Promise<void>) => {
                return callback(mockTx);
            });

            await deleteClientAndAuthUser(1);

            expect(mockTx.client.delete).toHaveBeenCalled();
            expect(mockTx.user.delete).not.toHaveBeenCalled();
        });
    });
});

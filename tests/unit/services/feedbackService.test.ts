// tests/unit/services/feedbackService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    upsertFeedbackThread,
    getFeedbackThreadWithMessages,
    listFeedbackThreadsForUser,
    createFeedbackMessage,
} from "@/features/feedback/server/feedbackService";
import { prisma } from "@/lib/prisma";

// Mock Prisma
vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        feedbackThread: {
            findFirst: vi.fn(),
            findUniqueOrThrow: vi.fn(),
            findUnique: vi.fn(),
            findMany: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
        },
        feedbackMessage: {
            create: vi.fn(),
        },
    },
}));

describe("feedbackService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("upsertFeedbackThread", () => {
        it("should create new thread when none exists", async () => {
            const input = {
                clientId: 1,
                clientTaskId: 10,
                trainerId: "trainer-123",
            };

            const createdThread = {
                id: 1,
                clientId: 1,
                trainerId: "trainer-123",
                clientTaskId: 10,
                createdAt: new Date(),
                updatedAt: new Date(),
                client: { id: 1, name: "Cliente Teste" },
                clientTask: { id: 10, title: "Treino A" },
                messages: [],
            };

            (prisma.feedbackThread.findFirst as any).mockResolvedValue(null);
            (prisma.feedbackThread.create as any).mockResolvedValue(createdThread);

            const result = await upsertFeedbackThread(input);

            expect(prisma.feedbackThread.findFirst).toHaveBeenCalledWith({
                where: {
                    clientId: 1,
                    trainerId: "trainer-123",
                    clientTaskId: 10,
                },
            });

            expect(prisma.feedbackThread.create).toHaveBeenCalledWith({
                data: {
                    clientId: 1,
                    trainerId: "trainer-123",
                    clientTaskId: 10,
                },
                include: expect.objectContaining({
                    client: expect.any(Object),
                    clientTask: expect.any(Object),
                    messages: expect.any(Object),
                }),
            });

            expect(result).toEqual(createdThread);
        });

        it("should return existing thread when found", async () => {
            const input = {
                clientId: 1,
                clientTaskId: 10,
                trainerId: "trainer-123",
            };

            const existingThread = {
                id: 5,
                clientId: 1,
                trainerId: "trainer-123",
                clientTaskId: 10,
            };

            const fullThread = {
                ...existingThread,
                client: { id: 1, name: "Cliente Teste" },
                clientTask: { id: 10, title: "Treino A" },
                messages: [
                    {
                        id: 1,
                        content: "Olá",
                        author: { id: "trainer-123", name: "Treinador", role: "PROVIDER" },
                    },
                ],
            };

            (prisma.feedbackThread.findFirst as any).mockResolvedValue(existingThread);
            (prisma.feedbackThread.findUniqueOrThrow as any).mockResolvedValue(fullThread);

            const result = await upsertFeedbackThread(input);

            expect(prisma.feedbackThread.findFirst).toHaveBeenCalled();
            expect(prisma.feedbackThread.findUniqueOrThrow).toHaveBeenCalledWith({
                where: { id: 5 },
                include: expect.any(Object),
            });
            expect(prisma.feedbackThread.create).not.toHaveBeenCalled();
            expect(result).toEqual(fullThread);
        });

        it("should handle null clientTaskId (general thread)", async () => {
            const input = {
                clientId: 1,
                clientTaskId: 0, // 0 ou falsy vira null
                trainerId: "trainer-123",
            };

            const createdThread = {
                id: 2,
                clientId: 1,
                trainerId: "trainer-123",
                clientTaskId: null,
                client: { id: 1, name: "Cliente Teste" },
                clientTask: null,
                messages: [],
            };

            (prisma.feedbackThread.findFirst as any).mockResolvedValue(null);
            (prisma.feedbackThread.create as any).mockResolvedValue(createdThread);

            await upsertFeedbackThread(input);

            expect(prisma.feedbackThread.findFirst).toHaveBeenCalledWith({
                where: {
                    clientId: 1,
                    trainerId: "trainer-123",
                    clientTaskId: null,
                },
            });

            expect(prisma.feedbackThread.create).toHaveBeenCalledWith({
                data: {
                    clientId: 1,
                    trainerId: "trainer-123",
                    clientTaskId: null,
                },
                include: expect.any(Object),
            });
        });

        it("should include all related data when creating", async () => {
            const input = {
                clientId: 1,
                clientTaskId: 10,
                trainerId: "trainer-123",
            };

            (prisma.feedbackThread.findFirst as any).mockResolvedValue(null);
            (prisma.feedbackThread.create as any).mockResolvedValue({});

            await upsertFeedbackThread(input);

            expect(prisma.feedbackThread.create).toHaveBeenCalledWith({
                data: expect.any(Object),
                include: {
                    client: { select: { id: true, name: true } },
                    clientTask: { select: { id: true, title: true } },
                    messages: {
                        orderBy: { createdAt: "asc" },
                        take: 0,
                        include: {
                            author: { select: { id: true, name: true, role: true } },
                        },
                    },
                },
            });
        });
    });

    describe("getFeedbackThreadWithMessages", () => {
        it("should return thread with all messages", async () => {
            const mockThread = {
                id: 1,
                clientId: 1,
                trainerId: "trainer-123",
                client: {
                    id: 1,
                    name: "Cliente Teste",
                    authUserId: "client-user-123",
                },
                clientTask: { id: 10, title: "Treino A" },
                messages: [
                    {
                        id: 1,
                        content: "Primeira mensagem",
                        createdAt: new Date("2024-01-01"),
                        author: { id: "trainer-123", name: "Treinador", role: "PROVIDER" },
                    },
                    {
                        id: 2,
                        content: "Segunda mensagem",
                        createdAt: new Date("2024-01-02"),
                        author: { id: "client-user-123", name: "Cliente", role: "CLIENT" },
                    },
                ],
            };

            (prisma.feedbackThread.findUnique as any).mockResolvedValue(mockThread);

            const result = await getFeedbackThreadWithMessages(1);

            expect(prisma.feedbackThread.findUnique).toHaveBeenCalledWith({
                where: { id: 1 },
                include: {
                    client: {
                        select: {
                            id: true,
                            name: true,
                            authUserId: true,
                        },
                    },
                    clientTask: { select: { id: true, title: true } },
                    messages: {
                        orderBy: { id: "desc" },
                        take: 101,
                        include: {
                            author: { select: { id: true, name: true, role: true } },
                        },
                    },
                },
            });

            expect(result).toMatchObject({
                ...mockThread,
                messages: [...mockThread.messages].reverse(),
                messagesHasMore: false,
                messagesCursor: 2,
            });
            expect(result?.messages).toHaveLength(2);
        });

        it("should return null when thread not found", async () => {
            (prisma.feedbackThread.findUnique as any).mockResolvedValue(null);

            const result = await getFeedbackThreadWithMessages(999);

            expect(result).toBeNull();
        });

        it("should include authUserId from client", async () => {
            const mockThread = {
                id: 1,
                client: {
                    id: 1,
                    name: "Cliente",
                    authUserId: "auth-user-id",
                },
                clientTask: null,
                messages: [],
            };

            (prisma.feedbackThread.findUnique as any).mockResolvedValue(mockThread);

            const result = await getFeedbackThreadWithMessages(1);

            expect(result?.client.authUserId).toBe("auth-user-id");
        });
    });

    describe("listFeedbackThreadsForUser", () => {
        it("should list threads for CLIENT role", async () => {
            const mockThreads = [
                {
                    id: 1,
                    client: { id: 1, name: "Meu Cliente" },
                    clientTask: { id: 10, title: "Treino A" },
                    messages: [
                        {
                            id: 1,
                            content: "Última msg",
                            author: { id: "trainer-123", name: "Treinador", role: "PROVIDER" },
                        },
                    ],
                    updatedAt: new Date("2024-01-02"),
                },
            ];

            (prisma.feedbackThread.findMany as any).mockResolvedValue(mockThreads);

            const result = await listFeedbackThreadsForUser({
                userId: "client-user-123",
                role: "CLIENT",
            });

            expect(prisma.feedbackThread.findMany).toHaveBeenCalledWith({
                where: {
                    client: {
                        authUserId: "client-user-123",
                    },
                },
                take: 50,
                include: expect.any(Object),
                skip: 0,
                orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            });

            expect(result).toEqual(mockThreads);
        });

        it("should list threads for PROVIDER role", async () => {
            const mockThreads = [
                {
                    id: 1,
                    client: { id: 1, name: "Cliente 1" },
                    messages: [],
                },
                {
                    id: 2,
                    client: { id: 2, name: "Cliente 2" },
                    messages: [],
                },
            ];

            (prisma.feedbackThread.findMany as any).mockResolvedValue(mockThreads);

            const result = await listFeedbackThreadsForUser({
                userId: "trainer-123",
                role: "PROVIDER",
            });

            expect(prisma.feedbackThread.findMany).toHaveBeenCalledWith({
                where: {
                    trainerId: "trainer-123",
                },
                take: 50,
                include: expect.any(Object),
                skip: 0,
                orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            });

            expect(result).toHaveLength(2);
        });

        it("should list all threads for ADMIN role", async () => {
            const mockThreads = [
                { id: 1, client: { id: 1, name: "Cliente 1" }, messages: [] },
                { id: 2, client: { id: 2, name: "Cliente 2" }, messages: [] },
                { id: 3, client: { id: 3, name: "Cliente 3" }, messages: [] },
            ];

            (prisma.feedbackThread.findMany as any).mockResolvedValue(mockThreads);

            const result = await listFeedbackThreadsForUser({
                userId: "admin-123",
                role: "ADMIN",
            });

            expect(prisma.feedbackThread.findMany).toHaveBeenCalledWith({
                where: {}, // Sem filtro para admin
                take: 50,
                include: expect.any(Object),
                skip: 0,
                orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            });

            expect(result).toHaveLength(3);
        });

        it("should return empty for null role", async () => {
            (prisma.feedbackThread.findMany as any).mockResolvedValue([]);

            const result = await listFeedbackThreadsForUser({
                userId: "user-123",
                role: null,
            });

            expect(prisma.feedbackThread.findMany).toHaveBeenCalledWith({
                where: { id: -1 }, // Query impossível
                take: 50,
                include: expect.any(Object),
                skip: 0,
                orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
            });

            expect(result).toEqual([]);
        });

        it("should include only last message from each thread", async () => {
            const mockThreads = [
                {
                    id: 1,
                    client: { id: 1, name: "Cliente", authUser: { image: null } },
                    clientTask: { id: 10, title: "Treino" },
                    messages: [
                        {
                            id: 5,
                            content: "Última mensagem",
                            createdAt: new Date("2024-01-05"),
                            author: { id: "user-1", name: "User", role: "CLIENT" },
                        },
                    ],
                },
            ];

            (prisma.feedbackThread.findMany as any).mockResolvedValue(mockThreads);

            await listFeedbackThreadsForUser({
                userId: "trainer-123",
                role: "PROVIDER",
            });

            expect(prisma.feedbackThread.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    include: {
                        client: {
                            select: {
                                id: true,
                                name: true,
                                authUser: { select: { image: true } },
                            },
                        },
                        clientTask: { select: { id: true, title: true } },
                        messages: {
                            orderBy: { createdAt: "desc" },
                            take: 1, // Apenas a última
                            include: {
                                author: { select: { id: true, name: true, role: true } },
                            },
                        },
                    },
                })
            );
        });

        it("should order threads by updatedAt desc", async () => {
            (prisma.feedbackThread.findMany as any).mockResolvedValue([]);

            await listFeedbackThreadsForUser({
                userId: "user-123",
                role: "PROVIDER",
            });

            expect(prisma.feedbackThread.findMany).toHaveBeenCalledWith(
                expect.objectContaining({
                    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
                })
            );
        });
    });

    describe("createFeedbackMessage", () => {
        it("should create message from client", async () => {
            const input = {
                threadId: 1,
                authorId: "client-user-123",
                content: "Mensagem do cliente",
                isFromClient: true,
            };

            const createdMessage = {
                id: 1,
                threadId: 1,
                authorId: "client-user-123",
                content: "Mensagem do cliente",
                isFromClient: true,
                createdAt: new Date(),
                author: {
                    id: "client-user-123",
                    name: "Cliente Teste",
                    role: "CLIENT",
                },
            };

            (prisma.feedbackMessage.create as any).mockResolvedValue(createdMessage);
            (prisma.feedbackThread.update as any).mockResolvedValue({});

            const result = await createFeedbackMessage(input);

            expect(prisma.feedbackMessage.create).toHaveBeenCalledWith({
                data: {
                    threadId: 1,
                    authorId: "client-user-123",
                    content: "Mensagem do cliente",
                    isFromClient: true,
                },
                include: {
                    author: { select: { id: true, name: true, role: true } },
                },
            });

            expect(result).toEqual(createdMessage);
        });

        it("should create message from trainer", async () => {
            const input = {
                threadId: 1,
                authorId: "trainer-123",
                content: "Mensagem do treinador",
                isFromClient: false,
            };

            const createdMessage = {
                id: 2,
                threadId: 1,
                authorId: "trainer-123",
                content: "Mensagem do treinador",
                isFromClient: false,
                createdAt: new Date(),
                author: {
                    id: "trainer-123",
                    name: "Treinador",
                    role: "PROVIDER",
                },
            };

            (prisma.feedbackMessage.create as any).mockResolvedValue(createdMessage);
            (prisma.feedbackThread.update as any).mockResolvedValue({});

            const result = await createFeedbackMessage(input);

            expect(result.isFromClient).toBe(false);
            expect(result.author.role).toBe("PROVIDER");
        });

        it("should update thread updatedAt timestamp", async () => {
            const input = {
                threadId: 1,
                authorId: "user-123",
                content: "Test message",
                isFromClient: true,
            };

            const mockDate = new Date("2024-01-15T10:00:00Z");
            vi.useFakeTimers();
            vi.setSystemTime(mockDate);

            (prisma.feedbackMessage.create as any).mockResolvedValue({
                id: 1,
                author: { id: "user-123", name: "User", role: "CLIENT" },
            });
            (prisma.feedbackThread.update as any).mockResolvedValue({});

            await createFeedbackMessage(input);

            expect(prisma.feedbackThread.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: { updatedAt: expect.any(Date) },
            });

            vi.useRealTimers();
        });

        it("should include author data in returned message", async () => {
            const input = {
                threadId: 1,
                authorId: "user-123",
                content: "Message",
                isFromClient: true,
            };

            const createdMessage = {
                id: 1,
                author: {
                    id: "user-123",
                    name: "Test User",
                    role: "CLIENT",
                },
            };

            (prisma.feedbackMessage.create as any).mockResolvedValue(createdMessage);
            (prisma.feedbackThread.update as any).mockResolvedValue({});

            const result = await createFeedbackMessage(input);

            expect(result.author).toEqual({
                id: "user-123",
                name: "Test User",
                role: "CLIENT",
            });
        });

        it("should handle long message content", async () => {
            const longContent = "A".repeat(5000);
            const input = {
                threadId: 1,
                authorId: "user-123",
                content: longContent,
                isFromClient: true,
            };

            (prisma.feedbackMessage.create as any).mockResolvedValue({
                id: 1,
                content: longContent,
                author: { id: "user-123", name: "User", role: "CLIENT" },
            });
            (prisma.feedbackThread.update as any).mockResolvedValue({});

            const result = await createFeedbackMessage(input);

            expect(result.content).toHaveLength(5000);
        });
    });
});

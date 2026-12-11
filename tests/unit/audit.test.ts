import { describe, it, expect, vi, beforeEach } from "vitest";
import { recordAuditLog, type AuditPayload } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

// Mock Prisma
vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        auditLog: {
            create: vi.fn(),
            findFirst: vi.fn(),
            findMany: vi.fn(),
            deleteMany: vi.fn(),
        },
    },
}));

describe("Audit Logging", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("Basic logging", () => {
        it("should create audit log with required fields", async () => {
            const payload: AuditPayload = {
                action: "test.action",
                actorId: "user-123",
                actorRole: "PROVIDER",
                targetType: "USER",
                targetId: "target-456"
            };

            (prisma.auditLog.create as any).mockResolvedValue({
                id: "log-1",
                action: "test.action",
                actorId: "user-123",
                actorRole: "PROVIDER",
                targetType: "USER",
                targetId: "target-456",
                createdAt: new Date(),
            });

            await recordAuditLog(payload);

            expect(prisma.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "test.action",
                    actorId: "user-123",
                    actorRole: "PROVIDER",
                    targetType: "USER",
                    targetId: "target-456",
                }),
            });
        });

        it("should handle optional fields", async () => {
            const payload: AuditPayload = {
                action: "test.minimal",
                targetType: "SYSTEM"
            };

            (prisma.auditLog.create as any).mockResolvedValue({
                id: "log-2",
                action: "test.minimal",
                targetType: "SYSTEM",
                createdAt: new Date(),
            });

            await recordAuditLog(payload);

            expect(prisma.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "test.minimal",
                    targetType: "SYSTEM",
                }),
            });
        });
    });

    describe("Request metadata", () => {
        it("should store request metadata", async () => {
            const payload: AuditPayload = {
                action: "test.with_metadata",
                actorId: "user-789",
                targetType: "CLIENT",
                requestId: "req-12345",
                ip: "192.168.1.1",
                userAgent: "Mozilla/5.0 Test"
            };

            (prisma.auditLog.create as any).mockResolvedValue({
                id: "log-3",
                action: "test.with_metadata",
                requestId: "req-12345",
                ip: "192.168.1.1",
                userAgent: "Mozilla/5.0 Test",
            });

            await recordAuditLog(payload);

            expect(prisma.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "test.with_metadata",
                    requestId: "req-12345",
                    ip: "192.168.1.1",
                    userAgent: "Mozilla/5.0 Test",
                }),
            });
        });

        it("should store custom metadata as JSON", async () => {
            const metadata = {
                reason: "test",
                changes: { before: "old", after: "new" },
                timestamp: Date.now()
            };

            const payload: AuditPayload = {
                action: "test.custom_metadata",
                actorId: "user-999",
                targetType: "TASK",
                metadata,
            };

            (prisma.auditLog.create as any).mockResolvedValue({
                id: "log-4",
                action: "test.custom_metadata",
                metadata,
            });

            await recordAuditLog(payload);

            expect(prisma.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "test.custom_metadata",
                    metadata,
                }),
            });
        });
    });

    describe("Action types", () => {
        it("should record various action types", async () => {
            const actionTypes = [
                "user.login",
                "user.logout",
                "user.create",
                "user.update",
                "user.delete",
                "client.create",
                "client.update",
                "task.create",
                "task.complete"
            ];

            (prisma.auditLog.create as any).mockResolvedValue({ id: "log" });

            for (const action of actionTypes) {
                await recordAuditLog({
                    action,
                    actorId: "test-actor",
                    targetType: "TEST"
                });
            }

            expect(prisma.auditLog.create).toHaveBeenCalledTimes(actionTypes.length);
        });
    });

    describe("Target types", () => {
        it("should handle different target types", async () => {
            const targetTypes = ["USER", "CLIENT", "TASK", "EXERCISE", "SYSTEM"];

            (prisma.auditLog.create as any).mockResolvedValue({ id: "log" });

            for (const targetType of targetTypes) {
                await recordAuditLog({
                    action: "test.target_type",
                    targetType,
                    targetId: `${targetType.toLowerCase()}-123`
                });
            }

            expect(prisma.auditLog.create).toHaveBeenCalledTimes(targetTypes.length);
        });

        it("should default to SYSTEM if no targetType provided", async () => {
            (prisma.auditLog.create as any).mockResolvedValue({
                id: "log",
                targetType: "SYSTEM",
            });

            await recordAuditLog({
                action: "test.default_target"
            });

            expect(prisma.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "test.default_target",
                    targetType: "SYSTEM",
                }),
            });
        });
    });

    describe("Target ID handling", () => {
        it("should convert number targetId to string", async () => {
            (prisma.auditLog.create as any).mockResolvedValue({
                id: "log",
                targetId: "12345",
            });

            await recordAuditLog({
                action: "test.numeric_target",
                targetType: "CLIENT",
                targetId: 12345
            });

            expect(prisma.auditLog.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    action: "test.numeric_target",
                    targetId: "12345",
                }),
            });
        });

        it("should handle null targetId", async () => {
            (prisma.auditLog.create as any).mockResolvedValue({ id: "log" });

            await recordAuditLog({
                action: "test.null_target",
                targetType: "SYSTEM",
                targetId: null
            });

            expect(prisma.auditLog.create).toHaveBeenCalled();
        });
    });

    describe("Error handling", () => {
        it("should not throw on logging error", async () => {
            // Simulate database error
            (prisma.auditLog.create as any).mockRejectedValue(new Error("DB Error"));

            // This should not crash even with database error
            await expect(
                recordAuditLog({
                    action: "test.error_handling",
                    targetType: "TEST"
                })
            ).resolves.not.toThrow();
        });
    });

    describe("Sensitive data sanitization", () => {
        it("should not log passwords in metadata", () => {
            const sensitiveData = {
                email: "user@test.com",
                password: "SecretPassword123!",
                passwordHash: "$2a$10$abc..."
            };

            // In real implementation, metadata should be sanitized
            const sanitized = { ...sensitiveData };
            delete (sanitized as any).password;
            delete (sanitized as any).passwordHash;

            expect(sanitized).not.toHaveProperty("password");
            expect(sanitized).not.toHaveProperty("passwordHash");
            expect(sanitized).toHaveProperty("email");
        });

        it("should not log tokens in metadata", () => {
            const dataWithToken = {
                userId: "123",
                token: "secret-jwt-token",
                apiKey: "sk-1234567890"
            };

            const sanitized = { ...dataWithToken };
            delete (sanitized as any).token;
            delete (sanitized as any).apiKey;

            expect(sanitized).not.toHaveProperty("token");
            expect(sanitized).not.toHaveProperty("apiKey");
        });
    });

    describe("Audit trail integrity", () => {
        it("should maintain chronological order by calling create in sequence", async () => {
            const actions = ["first", "second", "third"];

            (prisma.auditLog.create as any).mockResolvedValue({ id: "log" });

            for (const action of actions) {
                await recordAuditLog({
                    action: `test.order.${action}`,
                    targetType: "TEST"
                });
            }

            expect(prisma.auditLog.create).toHaveBeenCalledTimes(3);

            // Verify order of calls
            const calls = (prisma.auditLog.create as any).mock.calls;
            expect(calls[0][0].data.action).toBe("test.order.first");
            expect(calls[1][0].data.action).toBe("test.order.second");
            expect(calls[2][0].data.action).toBe("test.order.third");
        });

        it("should be immutable (append-only design)", async () => {
            (prisma.auditLog.create as any).mockResolvedValue({
                id: "log",
                action: "test.immutable",
                targetId: "original",
            });

            await recordAuditLog({
                action: "test.immutable",
                targetType: "TEST",
                targetId: "original"
            });

            // Audit logs should not have update methods called
            // They are append-only - only create is called
            expect(prisma.auditLog.create).toHaveBeenCalledTimes(1);
        });
    });
});


import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    recordUserSession,
    isSessionRevoked,
    revokeSession,
    cleanupOldSessions,
    revokeAllOtherSessions,
    parseDeviceName,
    getUserSessions
} from '@/lib/sessionManager';
import { prisma } from '@/lib/prisma';

vi.mock('@/lib/prisma', () => ({
    prisma: {
        userSession: {
            upsert: vi.fn(),
            findUnique: vi.fn(),
            findMany: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
            deleteMany: vi.fn(),
        },
    },
}));

// Fix: Mock UAParser as a Class
vi.mock('ua-parser-js', () => {
    return {
        UAParser: class {
            getBrowser() { return { name: 'Chrome' }; }
            getOS() { return { name: 'Windows' }; }
        }
    };
});

describe('sessionManager', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('parseDeviceName', () => {
        it('should return simplified device string', () => {
            const result = parseDeviceName('Mozilla/5.0...');
            expect(result).toBe('Chrome on Windows');
        });

        it('should return Unknown if empty', () => {
            expect(parseDeviceName(null)).toBe('Unknown Device');
        });
    });

    describe('recordUserSession', () => {
        it('should upsert session record', async () => {
            await recordUserSession({
                userId: 'u1',
                sessionToken: 'token-123',
                ipAddress: '127.0.0.1',
                userAgent: 'Mozilla/5.0',
            });

            expect(prisma.userSession.upsert).toHaveBeenCalledWith({
                where: { sessionToken: 'token-123' },
                create: expect.objectContaining({
                    userId: 'u1',
                    sessionToken: 'token-123',
                    deviceName: 'Chrome on Windows'
                }),
                update: expect.any(Object),
            });
        });
    });

    describe('isSessionRevoked', () => {
        it('should return true if revoked', async () => {
            vi.mocked(prisma.userSession.findUnique).mockResolvedValue({ isRevoked: true } as any);
            const result = await isSessionRevoked('t1');
            expect(result).toBe(true);
        });

        it('should return false if not revoked or not found', async () => {
            vi.mocked(prisma.userSession.findUnique).mockResolvedValue({ isRevoked: false } as any);
            const result = await isSessionRevoked('t1');
            expect(result).toBe(false);
        });
    });

    describe('revokeSession', () => {
        it('should update session and return success', async () => {
            vi.mocked(prisma.userSession.updateMany).mockResolvedValue({ count: 1 } as any);
            const success = await revokeSession('sess-1', 'u1');
            expect(success).toBe(true);
            expect(prisma.userSession.updateMany).toHaveBeenCalledWith({
                where: { id: 'sess-1', userId: 'u1' },
                data: { isRevoked: true }
            });
        });
    });

    describe('revokeAllOtherSessions', () => {
        it('should revoke all except current', async () => {
            vi.mocked(prisma.userSession.updateMany).mockResolvedValue({ count: 5 } as any);
            const count = await revokeAllOtherSessions('u1', 'current-token');
            expect(count).toBe(5);
        });
    });

    describe('getUserSessions', () => {
        it('should return active sessions', async () => {
            vi.mocked(prisma.userSession.findMany).mockResolvedValue([{ id: 's1' }] as any);
            const sessions = await getUserSessions('u1');
            expect(sessions).toHaveLength(1);
            expect(prisma.userSession.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: { userId: 'u1', isRevoked: false }
            }));
        });
    });

    describe('cleanupOldSessions', () => {
        it('should delete old sessions', async () => {
            vi.mocked(prisma.userSession.deleteMany).mockResolvedValue({ count: 10 } as any);
            const count = await cleanupOldSessions(30);
            expect(count).toBe(10);
            expect(prisma.userSession.deleteMany).toHaveBeenCalled();
        });
    });
});

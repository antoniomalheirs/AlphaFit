import { describe, it, expect, vi, beforeEach } from 'vitest';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcrypt';
import * as rateLimit from '@/lib/rateLimit';
import * as totpReplay from '@/lib/totpReplay';

// Mock dependencies
vi.mock('@/lib/prisma', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(),
        },
        userSession: {
            findFirst: vi.fn(),
        },
    },
    prismaBase: {},
}));

vi.mock('bcrypt', () => ({
    default: {
        compare: vi.fn().mockResolvedValue(true),
        hash: vi.fn().mockResolvedValue('hashed_pwm'),
    },
}));

vi.mock('@/lib/rateLimit', () => ({
    checkRateLimit: vi.fn(),
    buildRateLimitKey: vi.fn(),
    getClientIp: vi.fn(),
    getUserAgent: vi.fn(),
}));

vi.mock('@/lib/totpReplay', () => ({
    consumeWebLoginTOTP: vi.fn().mockResolvedValue('accepted'),
}));

vi.mock('@/lib/sessionManager', () => ({
    recordUserSession: vi.fn().mockResolvedValue(undefined),
    isSessionRevoked: vi.fn(),
    revokeSession: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({
    logError: vi.fn(),
    logInfo: vi.fn(),
    logWarn: vi.fn(),
}));

vi.mock('@/lib/audit', () => ({
    recordAuditLog: vi.fn(),
}));

vi.mock('@/lib/telemetry', () => ({
    startApiSpan: vi.fn().mockReturnValue({
        end: vi.fn(),
    }),
}));

function getCredentialsProvider() {
    const providers = authOptions.providers;
    if (!Array.isArray(providers)) return null;
    return providers.find(p => p.id === 'credentials') as any;
}

describe('Auth Service (NextAuth)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.mocked(rateLimit.getClientIp).mockReturnValue("unknown");
        vi.mocked(rateLimit.getUserAgent).mockReturnValue("unknown");
    });

    describe('Credentials Provider authorize()', () => {
        const provider = getCredentialsProvider();
        const authorize = provider?.options?.authorize ?? provider?.authorize;

        it('should be defined', () => {
            expect(authorize).toBeDefined();
        });

        it('should return null if fields are missing', async () => {
            const result = await authorize({}, {});
            expect(result).toBeNull();
        });

        it('should return null if usage password invalid', async () => {
            vi.mocked(rateLimit.checkRateLimit).mockResolvedValue({ ok: true } as any);
            (rateLimit.buildRateLimitKey as any).mockReturnValue('key');

            (prisma.user.findUnique as any).mockResolvedValue({
                id: '1',
                email: 'test@test.com',
                passwordHash: 'hashed',
            });
            // Mock bcrypt.compare to return false
            vi.mocked(bcrypt.compare).mockResolvedValue(false as any);

            const result = await authorize({ email: 'test@test.com', password: 'wrong' }, {});
            expect(result).toBeNull();
        });

        it('should login successfully with valid 2FA', async () => {
            vi.mocked(rateLimit.checkRateLimit).mockResolvedValue({ ok: true } as any);
            (rateLimit.buildRateLimitKey as any).mockReturnValue('key');

            (prisma.user.findUnique as any).mockResolvedValue({
                id: 'user-1',
                email: 'test@test.com',
                name: 'Test',
                passwordHash: 'hashed',
                role: 'CLIENT',
                twoFactorEnabled: true,
                twoFactorSecret: 'SECRET'
            });

            // Mock bcrypt.compare to return true
            vi.mocked(bcrypt.compare).mockResolvedValue(true as any);
            vi.mocked(totpReplay.consumeWebLoginTOTP).mockResolvedValue('accepted');

            // Ensure we pass headers object (even if empty) to avoid undefined checks failing if implementation changes
            const validReq = { headers: {} };

            const result = await authorize({
                email: 'test@test.com',
                password: 'correct',
                tfaCode: '123456'
            }, validReq);

            expect(result).toMatchObject({
                id: 'user-1',
                email: 'test@test.com',
                role: 'CLIENT'
            });
        });

        it('should login successfully without 2FA if disabled', async () => {
            vi.mocked(rateLimit.checkRateLimit).mockResolvedValue({ ok: true } as any);
            (rateLimit.buildRateLimitKey as any).mockReturnValue('key');

            (prisma.user.findUnique as any).mockResolvedValue({
                id: 'user-1',
                email: 'test@test.com',
                name: 'Test',
                passwordHash: 'hashed',
                role: 'PROVIDER',
                twoFactorEnabled: false
            });

            vi.mocked(bcrypt.compare).mockResolvedValue(true as any);

            const result = await authorize({ email: 'test@test.com', password: 'correct' }, { headers: {} });

            expect(result).toEqual(expect.objectContaining({
                id: 'user-1',
                role: 'PROVIDER'
            }));
        });
    });
});

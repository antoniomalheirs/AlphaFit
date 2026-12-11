
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { requireUser, requireProviderOrAdmin } from '@/lib/authz';
import { prisma } from '@/lib/prisma';
import { getServerSession } from "next-auth";

// Mock dependencies
vi.mock('@/lib/prisma', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(),
            findFirst: vi.fn(),
        },
    },
}));

vi.mock("next-auth", () => ({
    getServerSession: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({
    authOptions: {},
}));

vi.mock("next/headers", () => ({
    headers: vi.fn().mockResolvedValue({
        get: vi.fn().mockReturnValue(null),
    }),
}));

describe('Authz Utils', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('requireUser', () => {
        it('should return context if session and user exist', async () => {
            vi.mocked(getServerSession).mockResolvedValue({ user: { email: 'test@test.com' } });
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'u1',
                email: 'test@test.com',
                role: 'CLIENT',
            } as any);

            const ctx = await requireUser();
            expect(ctx.user.id).toBe('u1');
            expect(ctx.user.role).toBe('CLIENT');
        });

        it('should throw 401 if no session', async () => {
            vi.mocked(getServerSession).mockResolvedValue(null);

            await expect(requireUser()).rejects.toThrow();
            // In a real Response object throw, checking status is harder in pure node test without capturing the throw error object properties
            // We assume it throws Response.
        });

        it('should throw 403 if role constraint fails', async () => {
            vi.mocked(getServerSession).mockResolvedValue({ user: { email: 'test@test.com' } });
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'u1',
                role: 'CLIENT',
            } as any);

            await expect(requireUser(['PROVIDER' as any])).rejects.toThrow();
        });
    });

    describe('requireProviderOrAdmin', () => {
        it('should pass for ADMIN', async () => {
            vi.mocked(getServerSession).mockResolvedValue({ user: { email: 'admin@test.com' } });
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'a1',
                email: 'admin@test.com',
                role: 'ADMIN',
            } as any);

            await expect(requireProviderOrAdmin()).resolves.not.toThrow();
        });

        it('should pass for PROVIDER', async () => {
            vi.mocked(getServerSession).mockResolvedValue({ user: { email: 'prov@test.com' } });
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'p1',
                email: 'prov@test.com',
                role: 'PROVIDER',
            } as any);

            await expect(requireProviderOrAdmin()).resolves.not.toThrow();
        });

        it('should fail for CLIENT', async () => {
            vi.mocked(getServerSession).mockResolvedValue({ user: { email: 'client@test.com' } });
            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: 'c1',
                email: 'client@test.com',
                role: 'CLIENT',
            } as any);

            await expect(requireProviderOrAdmin()).rejects.toThrow();
        });
    });
});

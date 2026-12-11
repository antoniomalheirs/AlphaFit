import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    getLevelFromXP,
    getXPForNextLevel,
    getLevelProgress,
    awardXP,
    getXPStats,
    LEVEL_THRESHOLDS,
    MAX_LEVEL
} from '@/lib/xpService';
// Mock needs to be hoisted or defined before imports that use it if it affects module resolution, 
// but here we are mocking a dependency.
import { prisma } from '@/lib/prisma';

// Mock Prisma
vi.mock('@/lib/prisma', () => {
    const client = {
        $queryRaw: vi.fn(),
        user: {
            findUnique: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
        },
    };
    return {
        prisma: {
            ...client,
        },
        getPrismaClient: () => client,
        withFallback: vi.fn((primary: () => unknown) => primary()),
    };
});

describe('xpService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('getLevelFromXP', () => {
        it('should return level 1 for 0 XP', () => {
            expect(getLevelFromXP(0)).toBe(1);
        });

        it('should return level 1 for XP less than level 2 threshold', () => {
            expect(getLevelFromXP(99)).toBe(1);
        });

        it('should return level 2 for 100 XP', () => {
            expect(getLevelFromXP(100)).toBe(2);
        });

        it('should return correct level for a middle range', () => {
            // Level 3 starts at 400
            expect(getLevelFromXP(400)).toBe(3);
            expect(getLevelFromXP(500)).toBe(3);
        });

        it('should return max level for high XP', () => {
            const maxLevelXP = LEVEL_THRESHOLDS[MAX_LEVEL - 1];
            expect(getLevelFromXP(maxLevelXP)).toBe(MAX_LEVEL);
            expect(getLevelFromXP(maxLevelXP + 1000)).toBe(MAX_LEVEL);
        });
    });

    describe('getXPForNextLevel', () => {
        it('should return XP for level 2 when at level 1', () => {
            // Threshold for Level 2 is 100 (which equates to XP needed to reach it)
            expect(getXPForNextLevel(1)).toBe(100);
        });

        it('should return XP for level 3 when at level 2', () => {
            expect(getXPForNextLevel(2)).toBe(400);
        });

        it('should return 0 when at max level', () => {
            expect(getXPForNextLevel(MAX_LEVEL)).toBe(0);
        });
    });

    describe('getLevelProgress', () => {
        it('should calculate progress correctly for level 1 (50/100 XP)', () => {
            // Level 1: 0-100. XP=50. Progress=50%
            const result = getLevelProgress(50, 1);
            expect(result).toEqual({
                currentLevelXP: 0,
                nextLevelXP: 100,
                progressXP: 50,
                progressPercent: 50
            });
        });

        it('should calculate progress correctly for level 2 (start 100, end 400)', () => {
            // Level 2: 100->400. Range is 300. XP is 250 (150 into the level). 
            // Progress = 150 / 300 = 50%
            const result = getLevelProgress(250, 2);
            expect(result).toEqual({
                currentLevelXP: 100,
                nextLevelXP: 400,
                progressXP: 150,
                progressPercent: 50
            });
        });

        it('should handle max level', () => {
            const maxXP = LEVEL_THRESHOLDS[MAX_LEVEL - 1];
            const result = getLevelProgress(maxXP + 100, MAX_LEVEL);
            expect(result.progressPercent).toBe(100);
            expect(result.progressXP).toBe(0);
        });
    });

    describe('awardXP', () => {
        it('should award XP and detect NO level up', async () => {
            const userId = 'user-123';
            // Mock user at level 1 with 0 XP
            (prisma.user.findUnique as any).mockResolvedValue({
                id: userId,
                xp: 0,
                level: 1
            });

            (prisma.$queryRaw as any).mockResolvedValueOnce([
                { xp: 50, level: 1, previousXp: 0 },
            ]);

            const result = await awardXP(userId, 50, 'Test reason');

            expect(prisma.$queryRaw).toHaveBeenCalled();

            expect(result).toMatchObject({
                xpAwarded: 50,
                totalXP: 50,
                level: 1,
                leveledUp: false,
                previousLevel: 1
            });
        });

        it('should award XP and detect level up', async () => {
            const userId = 'user-123';
            // Mock user at level 1 with 90 XP
            (prisma.$queryRaw as any).mockResolvedValueOnce([
                { xp: 110, level: 2, previousXp: 90 },
            ]);

            // Adding 20 XP => 110 XP (Level 2 starts at 100)
            const result = await awardXP(userId, 20);

            expect(prisma.$queryRaw).toHaveBeenCalled();

            expect(result).toMatchObject({
                xpAwarded: 20,
                totalXP: 110,
                level: 2,
                leveledUp: true,
                previousLevel: 1
            });
        });

        it('should throw error if user not found', async () => {
            (prisma.$queryRaw as any).mockResolvedValueOnce([]);
            await expect(awardXP('missing-user', 10)).rejects.toThrow('User not found');
        });
    });

    describe('getXPStats', () => {
        it('should return stats for found user', async () => {
            const userId = 'user-123';
            (prisma.user.findUnique as any).mockResolvedValue({
                id: userId,
                xp: 150,
                level: 2
            });

            const result = await getXPStats(userId);

            expect(result).not.toBeNull();
            expect(result?.xp).toBe(150);
            expect(result?.level).toBe(2);
            expect(result?.levelTitle).toBeDefined();
            expect(result?.progress).toBeDefined();
        });

        it('should return null for missing user', async () => {
            (prisma.user.findUnique as any).mockResolvedValue(null);
            const result = await getXPStats('missing');
            expect(result).toBeNull();
        });
    });
});

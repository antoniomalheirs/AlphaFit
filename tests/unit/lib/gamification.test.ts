
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { awardXP, getLevelFromXP, getLevelProgress } from '@/lib/xpService';
import { checkAndAwardBadges } from '@/lib/badgeService';
import { BadgeType } from '@/generated/prisma/client';
import { updateStreak } from '@/lib/streakService';
import { prisma } from '@/lib/prisma';

// Mock Prisma
vi.mock('@/lib/prisma', () => {
    const client = {
        $queryRaw: vi.fn(),
        user: {
            findUnique: vi.fn(),
            update: vi.fn(),
            updateMany: vi.fn(),
            findFirst: vi.fn(),
        },
        badge: {
            create: vi.fn(),
            findMany: vi.fn(),
        },
    };
    return {
        prisma: { ...client },
        getPrismaClient: () => client,
        withFallback: vi.fn((primary: () => unknown) => primary()),
    };
});

// Mock streakFreezeService
vi.mock('@/lib/streakFreezeService', () => ({
    consumeStreakFreeze: vi.fn().mockResolvedValue(true),
    awardStreakFreezes: vi.fn().mockResolvedValue({ awarded: 1, total: 1 }),
    getFreezesForMilestone: vi.fn((m: number) => m === 7 ? 1 : m === 14 ? 1 : m === 30 ? 2 : 0),
}));

describe('Gamification Logic', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('XP Service', () => {
        it('should calculate level correctly from XP', () => {
            expect(getLevelFromXP(0)).toBe(1);
            expect(getLevelFromXP(99)).toBe(1);
            expect(getLevelFromXP(100)).toBe(2);
            expect(getLevelFromXP(399)).toBe(2);
            expect(getLevelFromXP(400)).toBe(3);
            expect(getLevelFromXP(10000)).toBe(11); // Threshold for level 11
        });

        it('should calculate progress correctly', () => {
            // Level 1 (0-100 XP)
            const progressLvl1 = getLevelProgress(50, 1);
            expect(progressLvl1.progressPercent).toBe(50);
            expect(progressLvl1.currentLevelXP).toBe(0);
            expect(progressLvl1.nextLevelXP).toBe(100);

            // Level 2 (100-400 XP) -> Total range 300. Current XP 250 = 150 into level. 150/300 = 50%
            const progressLvl2 = getLevelProgress(250, 2);
            expect(progressLvl2.progressPercent).toBe(50);
        });

        it('should award XP and detect level up', async () => {
            const userId = 'user-1';
            const initialXP = 90; // Level 1
            const awardAmount = 20; // Total 110 -> Level 2

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                xp: initialXP,
                level: 1,
            } as any);
            vi.mocked(prisma.$queryRaw).mockResolvedValueOnce([
                { xp: 110, level: 2, previousXp: 90 },
            ] as any);

            const result = await awardXP(userId, awardAmount, 'Test Reward');

            expect(result.xpAwarded).toBe(awardAmount);
            expect(result.totalXP).toBe(110);
            expect(result.level).toBe(2);
            expect(result.leveledUp).toBe(true);

            expect(prisma.$queryRaw).toHaveBeenCalled();
        });
    });

    describe('Badge Service', () => {
        it('should award first workout badge', async () => {
            const userId = 'user-badge-1';

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 1,
                totalWorkouts: 1, // First workout done
                badges: [], // No badges yet
                workoutsCostas: 0,
                workoutsPeito: 0,
                workoutsPernas: 0,
                workoutsOmbro: 0,
                workoutsBracos: 0,
                workoutsCore: 0,
            } as any);

            const newBadges = await checkAndAwardBadges(userId);

            expect(newBadges).toContain(BadgeType.FIRST_WORKOUT);
            expect(prisma.badge.create).toHaveBeenCalledWith({
                data: { userId, type: BadgeType.FIRST_WORKOUT },
            });
        });

        it('should not re-award existing badges', async () => {
            const userId = 'user-badge-2';

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 1,
                totalWorkouts: 1,
                badges: [{ type: BadgeType.FIRST_WORKOUT }], // Already has badge
                workoutsCostas: 0,
                workoutsPeito: 0,
                workoutsPernas: 0,
                workoutsOmbro: 0,
                workoutsBracos: 0,
                workoutsCore: 0,
            } as any);

            const newBadges = await checkAndAwardBadges(userId);

            expect(newBadges).not.toContain(BadgeType.FIRST_WORKOUT);
            expect(prisma.badge.create).not.toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({ type: BadgeType.FIRST_WORKOUT })
            }));
        });

        it('should award streak badge', async () => {
            const userId = 'user-badge-3';

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 7, // 7 day streak
                totalWorkouts: 10,
                badges: [],
                workoutsCostas: 0,
                workoutsPeito: 0,
                workoutsPernas: 0,
                workoutsOmbro: 0,
                workoutsBracos: 0,
                workoutsCore: 0,
            } as any);

            const newBadges = await checkAndAwardBadges(userId);

            expect(newBadges).toContain(BadgeType.STREAK_7);
        });

        it('should award muscle group badge after 10 workouts', async () => {
            const userId = 'user-badge-4';

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 1,
                totalWorkouts: 10,
                badges: [],
                workoutsCostas: 9, // Will hit 10 after this workout
                workoutsPeito: 0,
                workoutsPernas: 0,
                workoutsOmbro: 0,
                workoutsBracos: 0,
                workoutsCore: 0,
            } as any);

            const newBadges = await checkAndAwardBadges(userId, { trainingType: 'COSTAS' });

            expect(newBadges).toContain(BadgeType.MASTER_COSTAS);
        });

        it('should not award muscle group badge before 10 workouts', async () => {
            const userId = 'user-badge-5';

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 1,
                totalWorkouts: 5,
                badges: [],
                workoutsCostas: 5, // Will be 6 after this workout, not enough
                workoutsPeito: 0,
                workoutsPernas: 0,
                workoutsOmbro: 0,
                workoutsBracos: 0,
                workoutsCore: 0,
            } as any);

            const newBadges = await checkAndAwardBadges(userId, { trainingType: 'COSTAS' });

            expect(newBadges).not.toContain(BadgeType.MASTER_COSTAS);
        });
    });

    describe('Streak Service', () => {
        it('should increment streak if trained yesterday', async () => {
            const userId = 'user-streak-1';
            const now = new Date();
            const yesterday = new Date(now);
            yesterday.setDate(yesterday.getDate() - 1);

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 5,
                longestStreak: 10,
                lastTrainingDate: yesterday,
                totalWorkouts: 20,
                streakFreezes: 0,
            } as any);

            const result = await updateStreak(userId);

            expect(result.currentStreak).toBe(6);
            expect(result.isNewStreak).toBe(true); // Should affect UI "streak continued"
        });

        it('should reset streak if missed a day', async () => {
            const userId = 'user-streak-2';
            const now = new Date();
            const twoDaysAgo = new Date(now);
            twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 10, // Old streak
                longestStreak: 10,
                lastTrainingDate: twoDaysAgo,
                totalWorkouts: 50,
                streakFreezes: 0,
            } as any);

            const result = await updateStreak(userId);

            expect(result.currentStreak).toBe(1); // Reset to 1 (today's workout)
        });

        it('should maintain streak if already trained today', async () => {
            const userId = 'user-streak-3';
            const now = new Date();

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 5,
                longestStreak: 5,
                lastTrainingDate: now, // Trained today
                totalWorkouts: 10,
                streakFreezes: 2,
            } as any);

            const result = await updateStreak(userId);

            expect(result.currentStreak).toBe(5); // No change
            expect(result.freezesAvailable).toBe(2);
        });

        it('should award freezes at 7-day milestone', async () => {
            const userId = 'user-streak-4';
            const now = new Date();
            const yesterday = new Date(now);
            yesterday.setDate(yesterday.getDate() - 1);

            vi.mocked(prisma.user.findUnique).mockResolvedValue({
                id: userId,
                currentStreak: 6, // Will become 7
                longestStreak: 6,
                lastTrainingDate: yesterday,
                totalWorkouts: 6,
                streakFreezes: 0,
            } as any);
            vi.mocked(prisma.user.update).mockResolvedValue({ streakFreezes: 1 } as any);

            const result = await updateStreak(userId);

            expect(result.currentStreak).toBe(7);
            expect(result.milestoneReached).toBe(7);
            expect(result.freezesAwarded).toBe(1);
        });
    });
});

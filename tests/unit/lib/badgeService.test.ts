import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
    checkAndAwardBadges,
    getUserBadges,
    getAllBadgesStatus
} from '@/lib/badgeService';
import { prisma } from '@/lib/prisma';
import { BadgeType } from '@/generated/prisma/client';
import { BADGE_INFO } from '@/lib/badgeInfo';

// Mock Prisma
vi.mock('@/lib/prisma', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(),
        },
        badge: {
            create: vi.fn(),
            findMany: vi.fn(),
        },
    },
}));

// Mock BadgeType if necessary, assuming it resolves correctly from imports 
// but if not, we can mock it. 
// Assuming the test runner can handle the import, otherwise we might need to mock the enum.
// The file imports from @/generated/prisma/client which might be just types or actual object.
// We'll trust the environment first.

describe('badgeService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('checkAndAwardBadges', () => {
        const userId = 'user-123';

        it('should return empty array if user not found', async () => {
            (prisma.user.findUnique as any).mockResolvedValue(null);
            const result = await checkAndAwardBadges(userId);
            expect(result).toEqual([]);
        });

        it('should award FIRST_WORKOUT on 1st workout if not earned', async () => {
            (prisma.user.findUnique as any).mockResolvedValue({
                currentStreak: 1,
                totalWorkouts: 1,
                badges: [] // No badges yet
            });

            const result = await checkAndAwardBadges(userId);

            expect(prisma.badge.create).toHaveBeenCalledWith({
                data: { userId, type: BadgeType.FIRST_WORKOUT }
            });
            expect(result).toContain(BadgeType.FIRST_WORKOUT);
        });

        it('should NOT award FIRST_WORKOUT if already earned', async () => {
            (prisma.user.findUnique as any).mockResolvedValue({
                currentStreak: 1,
                totalWorkouts: 5,
                badges: [{ type: BadgeType.FIRST_WORKOUT }]
            });

            const result = await checkAndAwardBadges(userId);

            expect(prisma.badge.create).not.toHaveBeenCalledWith({
                data: { userId, type: BadgeType.FIRST_WORKOUT }
            });
            expect(result).not.toContain(BadgeType.FIRST_WORKOUT);
        });

        it('should award multiple badges (Streak + Count)', async () => {
            (prisma.user.findUnique as any).mockResolvedValue({
                currentStreak: 7,
                totalWorkouts: 10,
                badges: []
            });

            // Set time to noon to avoid Early Bird / Night Owl
            const noon = new Date('2025-01-01T12:00:00');

            // Expect badges: FIRST_WORKOUT (>=1), WORKOUTS_10 (>=10), STREAK_7 (>=7)
            const result = await checkAndAwardBadges(userId, { workoutTime: noon });

            expect(result).toContain(BadgeType.FIRST_WORKOUT);
            expect(result).toContain(BadgeType.WORKOUTS_10);
            expect(result).toContain(BadgeType.STREAK_7);
            expect(prisma.badge.create).toHaveBeenCalledTimes(3);
        });

        it('should award EARLY_BIRD based on time context', async () => {
            (prisma.user.findUnique as any).mockResolvedValue({
                currentStreak: 1,
                totalWorkouts: 1,
                badges: []
            });

            // 6:30 AM
            const earlyTime = new Date('2025-01-01T06:30:00');

            const result = await checkAndAwardBadges(userId, { workoutTime: earlyTime });

            expect(result).toContain(BadgeType.EARLY_BIRD);
        });

        it('should award NIGHT_OWL based on time context', async () => {
            (prisma.user.findUnique as any).mockResolvedValue({
                currentStreak: 1,
                totalWorkouts: 1,
                badges: []
            });

            // 10:30 PM
            const lateTime = new Date('2025-01-01T22:30:00');

            const result = await checkAndAwardBadges(userId, { workoutTime: lateTime });

            expect(result).toContain(BadgeType.NIGHT_OWL);
        });
    });

    describe('getUserBadges', () => {
        it('should return badges with info mapped correctly', async () => {
            const now = new Date();
            (prisma.badge.findMany as any).mockResolvedValue([
                { type: BadgeType.FIRST_WORKOUT, earnedAt: now }
            ]);

            const result = await getUserBadges('user-1');

            expect(result).toHaveLength(1);
            expect(result[0].type).toBe(BadgeType.FIRST_WORKOUT);
            expect(result[0].earnedAt).toBe(now);
            expect(result[0].info).toEqual(BADGE_INFO[BadgeType.FIRST_WORKOUT]);
        });
    });

    describe('getAllBadgesStatus', () => {
        it('should mark earned badges as earned and others as locked', async () => {
            const now = new Date();
            (prisma.badge.findMany as any).mockResolvedValue([
                { type: BadgeType.FIRST_WORKOUT, earnedAt: now }
            ]);

            const result = await getAllBadgesStatus('user-1');

            // Find the earned badge
            const earned = result.find(b => b.type === BadgeType.FIRST_WORKOUT);
            expect(earned?.earned).toBe(true);
            expect(earned?.earnedAt).toBe(now);

            // Find a locked badge (e.g., STREAK_100)
            const locked = result.find(b => b.type === BadgeType.STREAK_100);

            // Note: If STREAK_100 is not in user badges, it should be false
            expect(locked?.earned).toBe(false);
            expect(locked?.earnedAt).toBeNull();
        });
    });
});

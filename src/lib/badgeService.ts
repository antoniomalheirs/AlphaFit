// src/lib/badgeService.ts
// Service for managing user badges and achievements

import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { BadgeType } from "@/generated/prisma/client";
import { BADGE_INFO, type BadgeInfo } from "@/lib/badgeInfo";

// Re-export BADGE_INFO for backwards compatibility
export { BADGE_INFO } from "@/lib/badgeInfo";
export type { BadgeInfo } from "@/lib/badgeInfo";

/**
 * Checks and awards any badges the user has earned.
 * Returns newly earned badges.
 */
export async function checkAndAwardBadges(
    userId: string,
    context?: {
        currentStreak?: number;
        totalWorkouts?: number;
        workoutTime?: Date;
        trainingType?: string;
    },
    db: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<BadgeType[]> {
    const newBadges: BadgeType[] = [];

    // Get user stats if not provided
    const user = await db.user.findUnique({
        where: { id: userId },
        select: {
            currentStreak: true,
            totalWorkouts: true,
            badges: { select: { type: true } },
            // Muscle group workout counts
            workoutsCostas: true,
            workoutsPeito: true,
            workoutsPernas: true,
            workoutsOmbro: true,
            workoutsBracos: true,
            workoutsCore: true,
        },
    });

    if (!user) return [];

    const streak = context?.currentStreak ?? user.currentStreak;
    const totalWorkouts = context?.totalWorkouts ?? user.totalWorkouts;
    const earnedTypes = new Set(user.badges.map((b) => b.type));
    const now = context?.workoutTime ?? new Date();
    const hour = now.getHours();
    const trainingType = context?.trainingType?.toUpperCase();

    // Helper to queue badge if not already earned
    const tryAward = (type: BadgeType) => {
        if (!earnedTypes.has(type)) {
            newBadges.push(type);
            earnedTypes.add(type);
        }
    };

    // Check first workout
    if (totalWorkouts >= 1) {
        tryAward(BadgeType.FIRST_WORKOUT);
    }

    // Check workout milestones
    if (totalWorkouts >= 10) tryAward(BadgeType.WORKOUTS_10);
    if (totalWorkouts >= 50) tryAward(BadgeType.WORKOUTS_50);
    if (totalWorkouts >= 100) tryAward(BadgeType.WORKOUTS_100);

    // Check streak milestones
    if (streak >= 7) tryAward(BadgeType.STREAK_7);
    if (streak >= 14) tryAward(BadgeType.STREAK_14);
    if (streak >= 30) tryAward(BadgeType.STREAK_30);
    if (streak >= 100) tryAward(BadgeType.STREAK_100);

    // Check time-based badges
    if (hour < 7) tryAward(BadgeType.EARLY_BIRD);
    if (hour >= 22) tryAward(BadgeType.NIGHT_OWL);

    // Check muscle group mastery badges (10 workouts each)
    // Also increment the counter for the training type
    if (trainingType) {
        const MUSCLE_BADGE_THRESHOLD = 10;

        const muscleTypeMap: Record<string, { countField: keyof typeof user; badge: BadgeType }> = {
            COSTAS: { countField: "workoutsCostas", badge: BadgeType.MASTER_COSTAS },
            PEITO: { countField: "workoutsPeito", badge: BadgeType.MASTER_PEITO },
            PERNAS: { countField: "workoutsPernas", badge: BadgeType.MASTER_PERNAS },
            OMBRO: { countField: "workoutsOmbro", badge: BadgeType.MASTER_OMBRO },
            BRACOS: { countField: "workoutsBracos", badge: BadgeType.MASTER_BRACOS },
            CORE: { countField: "workoutsCore", badge: BadgeType.MASTER_CORE },
        };

        const muscleConfig = muscleTypeMap[trainingType];
        if (muscleConfig) {
            const currentCount = user[muscleConfig.countField] as number;
            // Will be incremented by the caller, so check if we hit threshold
            if (currentCount + 1 >= MUSCLE_BADGE_THRESHOLD) {
                tryAward(muscleConfig.badge);
            }
        }
    }

    if (newBadges.length > 0) {
        const awarded: BadgeType[] = [];
        for (const type of newBadges) {
            try {
                await db.badge.create({ data: { userId, type } });
                awarded.push(type);
            } catch (error) {
                if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") continue;
                throw error;
            }
        }
        return awarded;
    }

    return newBadges;
}

/**
 * Gets all badges for a user with their info.
 */
export async function getUserBadges(userId: string): Promise<
    Array<{
        type: BadgeType;
        info: Omit<BadgeInfo, "type">;
        earnedAt: Date;
    }>
> {
    const badges = await prisma.badge.findMany({
        where: { userId },
        orderBy: { earnedAt: "desc" },
    });

    return badges.map((badge) => ({
        type: badge.type,
        info: BADGE_INFO[badge.type],
        earnedAt: badge.earnedAt,
    }));
}

/**
 * Gets all badges (earned and locked) for display.
 */
export async function getAllBadgesStatus(userId: string): Promise<
    Array<{
        type: BadgeType;
        info: Omit<BadgeInfo, "type">;
        earned: boolean;
        earnedAt: Date | null;
    }>
> {
    const earnedBadges = await prisma.badge.findMany({
        where: { userId },
    });

    const earnedMap = new Map(earnedBadges.map((b) => [b.type, b.earnedAt]));

    return Object.entries(BADGE_INFO).map(([type, info]) => ({
        type: type as BadgeType,
        info,
        earned: earnedMap.has(type as BadgeType),
        earnedAt: earnedMap.get(type as BadgeType) ?? null,
    }));
}

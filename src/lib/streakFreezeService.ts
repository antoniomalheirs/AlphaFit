// src/lib/streakFreezeService.ts
// Service for managing streak freeze protection

import { prisma } from "@/lib/prisma";

// Milestones that award streak freezes
const FREEZE_MILESTONES: Record<number, number> = {
    7: 1,   // 7-day streak = +1 freeze
    14: 1,  // 14-day streak = +1 freeze
    30: 2,  // 30-day streak = +2 freezes
    100: 3, // 100-day streak = +3 freezes
};

export type StreakFreezeStatus = {
    available: number;
    lastUsedAt: Date | null;
};

/**
 * Get the current streak freeze status for a user
 */
export async function getStreakFreezeStatus(userId: string): Promise<StreakFreezeStatus | null> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            streakFreezes: true,
            streakFreezeUsedAt: true,
        },
    });

    if (!user) return null;

    return {
        available: user.streakFreezes,
        lastUsedAt: user.streakFreezeUsedAt,
    };
}

/**
 * Award streak freezes to a user based on milestone reached
 */
export async function awardStreakFreezes(
    userId: string,
    milestone: number
): Promise<{ awarded: number; total: number }> {
    const freezesToAward = FREEZE_MILESTONES[milestone];

    if (!freezesToAward) {
        return { awarded: 0, total: 0 };
    }

    const user = await prisma.user.update({
        where: { id: userId },
        data: {
            streakFreezes: { increment: freezesToAward },
        },
        select: { streakFreezes: true },
    });

    console.log(`[StreakFreeze] User ${userId} awarded ${freezesToAward} freeze(s) for ${milestone}-day milestone. Total: ${user.streakFreezes}`);

    return {
        awarded: freezesToAward,
        total: user.streakFreezes,
    };
}

/**
 * Use a streak freeze to protect the user's streak
 * Returns true if freeze was used successfully, false if no freezes available
 */
export async function consumeStreakFreeze(userId: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { streakFreezes: true },
    });

    if (!user || user.streakFreezes <= 0) {
        return false;
    }

    await prisma.user.update({
        where: { id: userId },
        data: {
            streakFreezes: { decrement: 1 },
            streakFreezeUsedAt: new Date(),
        },
    });

    console.log(`[StreakFreeze] User ${userId} used a streak freeze. Remaining: ${user.streakFreezes - 1}`);

    return true;
}

/**
 * Check if user can use a streak freeze (has available freezes)
 */
export async function canUseStreakFreeze(userId: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { streakFreezes: true },
    });

    return (user?.streakFreezes ?? 0) > 0;
}

/**
 * Get the number of freezes awarded for a given milestone
 */
export function getFreezesForMilestone(milestone: number): number {
    return FREEZE_MILESTONES[milestone] ?? 0;
}

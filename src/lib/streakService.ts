// src/lib/streakService.ts
// Service for managing user training streaks

import { prisma } from "@/lib/prisma";
import { consumeStreakFreeze, getFreezesForMilestone } from "@/lib/streakFreezeService";

type StreakData = {
    currentStreak: number;
    longestStreak: number;
    totalWorkouts: number;
    lastTrainingDate: Date | null;
    isNewStreak: boolean;
    milestoneReached: number | null;
    // NEW: Streak freeze info
    freezeUsed: boolean;
    freezesAwarded: number;
    freezesAvailable: number;
};

const STREAK_MILESTONES = [7, 14, 30, 50, 100];

/**
 * Updates the user's streak when they complete a workout.
 * Returns updated streak data and any milestones reached.
 * Now also handles streak freezes: awards them at milestones.
 */
export async function updateStreak(userId: string, db: Pick<typeof prisma, "user"> = prisma): Promise<StreakData> {
    const user = await db.user.findUnique({
        where: { id: userId },
        select: {
            currentStreak: true,
            longestStreak: true,
            lastTrainingDate: true,
            totalWorkouts: true,
            streakFreezes: true,
        },
    });

    if (!user) {
        throw new Error("User not found");
    }

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const lastTraining = user.lastTrainingDate
        ? new Date(
            user.lastTrainingDate.getFullYear(),
            user.lastTrainingDate.getMonth(),
            user.lastTrainingDate.getDate()
        )
        : null;

    let newStreak = user.currentStreak;
    let isNewStreak = false;
    let milestoneReached: number | null = null;
    const freezeUsed = false;
    let freezesAwarded = 0;

    // Already trained today - no changes
    if (lastTraining && lastTraining.getTime() === today.getTime()) {
        return {
            currentStreak: user.currentStreak,
            longestStreak: user.longestStreak,
            totalWorkouts: user.totalWorkouts,
            lastTrainingDate: user.lastTrainingDate,
            isNewStreak: false,
            milestoneReached: null,
            freezeUsed: false,
            freezesAwarded: 0,
            freezesAvailable: user.streakFreezes,
        };
    }

    // Calculate yesterday
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (lastTraining && lastTraining.getTime() === yesterday.getTime()) {
        // Trained yesterday - continue streak
        newStreak = user.currentStreak + 1;
        isNewStreak = true;
    } else if (!lastTraining || lastTraining.getTime() < yesterday.getTime()) {
        // Didn't train yesterday - start new streak
        newStreak = 1;
        isNewStreak = user.currentStreak === 0; // Only "new" if coming from 0
    }

    // Check for milestone
    if (isNewStreak) {
        for (const milestone of STREAK_MILESTONES) {
            if (newStreak === milestone) {
                milestoneReached = milestone;
                break;
            }
        }
    }

    // Award milestone freezes and update the streak using the same client so
    // callers can make both changes part of one transaction.
    const newLongestStreak = Math.max(user.longestStreak, newStreak);
    const newTotalWorkouts = user.totalWorkouts + 1;
    let currentFreezes = user.streakFreezes;
    if (milestoneReached) {
        const freezeReward = getFreezesForMilestone(milestoneReached);
        if (freezeReward > 0) {
            const updated = await db.user.update({
                where: { id: userId },
                data: { streakFreezes: { increment: freezeReward } },
                select: { streakFreezes: true },
            });
            freezesAwarded = freezeReward;
            currentFreezes = updated.streakFreezes;
        }
    }

    await db.user.update({
        where: { id: userId },
        data: {
            currentStreak: newStreak,
            longestStreak: newLongestStreak,
            lastTrainingDate: now,
            totalWorkouts: newTotalWorkouts,
        },
    });

    return {
        currentStreak: newStreak,
        longestStreak: newLongestStreak,
        totalWorkouts: newTotalWorkouts,
        lastTrainingDate: now,
        isNewStreak,
        milestoneReached,
        freezeUsed,
        freezesAwarded,
        freezesAvailable: currentFreezes,
    };
}

/**
 * Gets the current streak data for a user.
 * Now checks for streak freeze usage if streak would be broken.
 */
export async function getStreak(userId: string): Promise<StreakData | null> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            currentStreak: true,
            longestStreak: true,
            lastTrainingDate: true,
            totalWorkouts: true,
            streakFreezes: true,
            streakFreezeUsedAt: true,
        },
    });

    if (!user) {
        return null;
    }

    // Check if streak is still valid (trained today or yesterday)
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const lastTraining = user.lastTrainingDate
        ? new Date(
            user.lastTrainingDate.getFullYear(),
            user.lastTrainingDate.getMonth(),
            user.lastTrainingDate.getDate()
        )
        : null;

    let currentStreak = user.currentStreak;
    let freezeUsed = false;
    let currentFreezes = user.streakFreezes;

    // If last training was before yesterday, streak would be broken
    if (lastTraining && lastTraining.getTime() < yesterday.getTime()) {
        // Check if we already used a freeze today
        const freezeUsedToday = user.streakFreezeUsedAt &&
            new Date(user.streakFreezeUsedAt.getFullYear(), user.streakFreezeUsedAt.getMonth(), user.streakFreezeUsedAt.getDate()).getTime() === today.getTime();

        if (!freezeUsedToday && user.streakFreezes > 0) {
            // Use a streak freeze to protect the streak!
            const freezeSuccess = await consumeStreakFreeze(userId);
            if (freezeSuccess) {
                freezeUsed = true;
                currentFreezes = user.streakFreezes - 1;
                console.log(`[Streak] User ${userId} streak protected by freeze! Streak: ${currentStreak}`);
                // Update lastTrainingDate to yesterday to "fill the gap"
                await prisma.user.update({
                    where: { id: userId },
                    data: { lastTrainingDate: yesterday },
                });
            }
        } else if (!freezeUsedToday) {
            // No freeze available, streak is broken
            currentStreak = 0;
            await prisma.user.update({
                where: { id: userId },
                data: { currentStreak: 0 },
            });
        }
        // If freeze was already used today, keep the streak as is
    }

    return {
        currentStreak,
        longestStreak: user.longestStreak,
        totalWorkouts: user.totalWorkouts,
        lastTrainingDate: user.lastTrainingDate,
        isNewStreak: false,
        milestoneReached: null,
        freezeUsed,
        freezesAwarded: 0,
        freezesAvailable: currentFreezes,
    };
}

/**
 * Checks if a specific streak milestone was reached.
 */
export function isStreakMilestone(streak: number): boolean {
    return STREAK_MILESTONES.includes(streak);
}

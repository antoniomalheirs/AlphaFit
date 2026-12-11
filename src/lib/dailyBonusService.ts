// src/lib/dailyBonusService.ts
// Service for managing daily login bonus rewards

import { prisma } from "@/lib/prisma";
import { getPrismaClient, withFallback } from "@/lib/prisma";
import { getLevelFromXP, levelCaseForXPIncrement } from "@/lib/xpService";

// XP rewards by day (1-7), index 0 = day 1
const DAILY_BONUS_XP = [10, 15, 20, 25, 30, 40, 100];
const MAX_STREAK_DAYS = 7;
const DAILY_BONUS_TIME_ZONE = "America/Sao_Paulo";

export type DailyBonusStatus = {
    streak: number;           // Current streak (1-7)
    lastClaimAt: Date | null; // Last claim timestamp
    canClaim: boolean;        // Can claim today
    nextReward: number;       // XP for next claim
    rewards: number[];        // All 7 days rewards
    todayIndex: number;       // Which day slot (0-6)
};

export type ClaimResult = {
    success: boolean;
    xpAwarded: number;
    newStreak: number;
    isWeekComplete: boolean;
    totalXP: number;
    level: number;
    leveledUp: boolean;
};

/**
 * Check if user can claim daily bonus (same day = already claimed)
 */
function isSameDay(date1: Date, date2: Date): boolean {
    return getDayOrdinal(date1) === getDayOrdinal(date2);
}

/**
 * Check if two dates are consecutive days
 */
function isConsecutiveDay(prev: Date, current: Date): boolean {
    return getDayOrdinal(current) - getDayOrdinal(prev) === 1;
}

/**
 * Compare calendar days in the product's Brazil timezone, independent of the
 * server host timezone and daylight-saving changes.
 */
function getDayOrdinal(date: Date): number {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: DAILY_BONUS_TIME_ZONE,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const year = Number(values.year);
    const month = Number(values.month);
    const day = Number(values.day);
    return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
}

/**
 * Get the current daily bonus status for a user
 */
export async function getDailyBonusStatus(userId: string): Promise<DailyBonusStatus> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            dailyBonusStreak: true,
            lastDailyBonusAt: true,
        },
    });

    if (!user) {
        throw new Error("User not found");
    }

    const now = new Date();
    const lastClaim = user.lastDailyBonusAt;
    let streak = user.dailyBonusStreak;

    // Check if already claimed today
    const alreadyClaimedToday = lastClaim && isSameDay(lastClaim, now);

    // Check if streak should reset (missed a day)
    if (lastClaim && !alreadyClaimedToday) {
        const isConsecutive = isConsecutiveDay(lastClaim, now);
        if (!isConsecutive) {
            // Streak broken - will reset on next claim
            streak = 0;
        }
    }

    // Calculate next reward index (streak is 1-based, array is 0-based)
    const nextIndex = streak % MAX_STREAK_DAYS;
    const nextReward = DAILY_BONUS_XP[nextIndex];

    return {
        streak: streak,
        lastClaimAt: lastClaim,
        canClaim: !alreadyClaimedToday,
        nextReward,
        rewards: DAILY_BONUS_XP,
        todayIndex: nextIndex,
    };
}

/**
 * Claim the daily bonus for a user
 */
export async function claimDailyBonus(userId: string): Promise<ClaimResult> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { lastDailyBonusAt: true, dailyBonusStreak: true },
    });
    if (!user) throw new Error("User not found");

    const now = new Date();
    const lastClaim = user.lastDailyBonusAt;
    const alreadyClaimedToday = lastClaim ? isSameDay(lastClaim, now) : false;
    const isConsecutive = lastClaim ? isConsecutiveDay(lastClaim, now) : false;
    const currentStreak = lastClaim && !alreadyClaimedToday && !isConsecutive
        ? 0
        : user.dailyBonusStreak;

    if (alreadyClaimedToday) {
        return {
            success: false,
            xpAwarded: 0,
            newStreak: currentStreak,
            isWeekComplete: false,
            totalXP: 0,
            level: 0,
            leveledUp: false,
        };
    }

    const newStreak = !lastClaim || !isConsecutive
        ? 1
        : (user.dailyBonusStreak % MAX_STREAK_DAYS) + 1;
    const xpReward = DAILY_BONUS_XP[newStreak - 1];
    const claim = (client: Pick<typeof prisma, "$queryRaw">) => client.$queryRaw<Array<{
        xp: number;
        level: number;
        previousXp: number;
    }>>`
        UPDATE "User"
        SET "dailyBonusStreak" = ${newStreak},
            "lastDailyBonusAt" = ${now},
            "xp" = "xp" + ${xpReward},
            "level" = GREATEST("level", ${levelCaseForXPIncrement(xpReward)})
        WHERE "id" = ${userId}
          AND "lastDailyBonusAt" IS NOT DISTINCT FROM ${lastClaim}
        RETURNING "xp", "level", "xp" - ${xpReward} AS "previousXp"
    `;
    const [result] = await withFallback(
        () => claim(prisma),
        () => claim(getPrismaClient()),
    );
    if (!result) {
        return {
            success: false,
            xpAwarded: 0,
            newStreak: currentStreak,
            isWeekComplete: false,
            totalXP: 0,
            level: 0,
            leveledUp: false,
        };
    }

    const previousLevel = getLevelFromXP(result.previousXp);
    console.log(`[DailyBonus] User ${userId} claimed day ${newStreak} bonus: +${xpReward} XP`);
    return {
        success: true,
        xpAwarded: xpReward,
        newStreak,
        isWeekComplete: newStreak === MAX_STREAK_DAYS,
        totalXP: result.xp,
        level: result.level,
        leveledUp: result.level > previousLevel,
    };
}

/**
 * Get the XP rewards array
 */
export function getDailyBonusRewards(): number[] {
    return [...DAILY_BONUS_XP];
}

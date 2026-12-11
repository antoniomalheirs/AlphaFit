// src/lib/xpService.ts
// Service for managing user XP and levels

import { Prisma } from "@/generated/prisma/client";
import { getPrismaClient, prisma, withFallback } from "@/lib/prisma";

// XP rewards for different actions
export const XP_REWARDS = {
    WORKOUT_COMPLETE: 100,      // Complete a workout
    STREAK_DAY: 25,             // Bonus per streak day
    BADGE_EARNED: 200,          // Earn a new badge
    FIRST_WORKOUT: 500,         // First workout bonus
    STREAK_7: 300,              // 7-day streak milestone
    STREAK_14: 500,             // 14-day streak milestone
    STREAK_30: 1000,            // 30-day streak milestone
    STREAK_100: 5000,           // 100-day streak milestone
} as const;

// Level thresholds (XP required to reach each level)
// Exponential growth: level N requires N^2 * 100 XP total
export const LEVEL_THRESHOLDS = [
    0,       // Level 1: 0 XP
    100,     // Level 2: 100 XP
    400,     // Level 3: 400 XP
    900,     // Level 4: 900 XP
    1600,    // Level 5: 1600 XP
    2500,    // Level 6: 2500 XP
    3600,    // Level 7: 3600 XP
    4900,    // Level 8: 4900 XP
    6400,    // Level 9: 6400 XP
    8100,    // Level 10: 8100 XP
    10000,   // Level 11: 10000 XP
    12100,   // Level 12: 12100 XP
    14400,   // Level 13: 14400 XP
    16900,   // Level 14: 16900 XP
    19600,   // Level 15: 19600 XP
    22500,   // Level 16: 22500 XP
    25600,   // Level 17: 25600 XP
    28900,   // Level 18: 28900 XP
    32400,   // Level 19: 32400 XP
    36100,   // Level 20: 36100 XP (MAX)
];

export const MAX_LEVEL = LEVEL_THRESHOLDS.length;

// Level names/titles
export const LEVEL_TITLES: Record<number, string> = {
    1: "Novato",
    2: "Iniciante",
    3: "Aprendiz",
    4: "Praticante",
    5: "Dedicado",
    6: "Comprometido",
    7: "Atleta",
    8: "Guerreiro",
    9: "Veterano",
    10: "Elite",
    11: "Mestre",
    12: "Campeão",
    13: "Lenda",
    14: "Titã",
    15: "Imortal",
    16: "Divino",
    17: "Supremo",
    18: "Transcendente",
    19: "Absoluto",
    20: "Perfeição",
};

// Level colors for UI
export const LEVEL_COLORS: Record<number, string> = {
    1: "#6b7280",   // gray
    2: "#84cc16",   // lime
    3: "#22c55e",   // green
    4: "#10b981",   // emerald
    5: "#14b8a6",   // teal
    6: "#06b6d4",   // cyan
    7: "#0ea5e9",   // sky
    8: "#3b82f6",   // blue
    9: "#6366f1",   // indigo
    10: "#8b5cf6",  // violet
    11: "#a855f7",  // purple
    12: "#d946ef",  // fuchsia
    13: "#ec4899",  // pink
    14: "#f43f5e",  // rose
    15: "#ef4444",  // red
    16: "#f97316",  // orange
    17: "#eab308",  // yellow
    18: "#fcd34d",  // amber light
    19: "#fef08a",  // yellow light
    20: "#fde047",  // gold
};

/**
 * Calculate level from XP
 */
export function getLevelFromXP(xp: number): number {
    for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
        if (xp >= LEVEL_THRESHOLDS[i]) {
            return i + 1;
        }
    }
    return 1;
}

/**
 * Get XP required for next level
 */
export function getXPForNextLevel(currentLevel: number): number {
    if (currentLevel >= MAX_LEVEL) return 0;
    return LEVEL_THRESHOLDS[currentLevel];
}

/**
 * Get XP progress toward next level
 */
export function getLevelProgress(xp: number, level: number): {
    currentLevelXP: number;
    nextLevelXP: number;
    progressXP: number;
    progressPercent: number;
} {
    if (level >= MAX_LEVEL) {
        return {
            currentLevelXP: LEVEL_THRESHOLDS[MAX_LEVEL - 1],
            nextLevelXP: LEVEL_THRESHOLDS[MAX_LEVEL - 1],
            progressXP: 0,
            progressPercent: 100,
        };
    }

    const currentLevelXP = LEVEL_THRESHOLDS[level - 1];
    const nextLevelXP = LEVEL_THRESHOLDS[level];
    const progressXP = xp - currentLevelXP;
    const xpNeeded = nextLevelXP - currentLevelXP;
    const progressPercent = Math.min(100, Math.round((progressXP / xpNeeded) * 100));

    return {
        currentLevelXP,
        nextLevelXP,
        progressXP,
        progressPercent,
    };
}

type XPResult = {
    xpAwarded: number;
    totalXP: number;
    level: number;
    leveledUp: boolean;
    previousLevel: number;
    levelTitle: string;
};

/** Gera o nível correspondente ao XP já incrementado dentro de uma instrução SQL. */
export function levelCaseForXPIncrement(amount: number) {
    // SQL CASE returns the first matching branch, so check the highest
    // threshold first to avoid capping every qualifying award at level 2.
    const cases = LEVEL_THRESHOLDS.slice(1).map((threshold, index) =>
        Prisma.sql`WHEN "xp" + ${amount} >= ${threshold} THEN ${index + 2}`
    ).reverse();
    return Prisma.sql`CASE ${Prisma.join(cases, " ")} ELSE 1 END`;
}

/**
 * Award XP to a user and update their level
 */
export async function awardXP(
    userId: string,
    amount: number,
    reason?: string,
    transactionClient?: Pick<Prisma.TransactionClient, "$queryRaw">,
): Promise<XPResult> {
    if (!Number.isSafeInteger(amount) || amount < 0) {
        throw new Error("XP amount must be a non-negative safe integer");
    }

    const update = (client: Pick<typeof prisma, "$queryRaw">) => client.$queryRaw<Array<{
        xp: number;
        level: number;
        previousXp: number;
    }>>`
        UPDATE "User"
        SET "xp" = "xp" + ${amount},
            "level" = GREATEST("level", ${levelCaseForXPIncrement(amount)})
        WHERE "id" = ${userId}
        RETURNING "xp", "level", "xp" - ${amount} AS "previousXp"
    `;
    const [updated] = transactionClient
        ? await update(transactionClient)
        : await withFallback(
            () => update(prisma),
            () => update(getPrismaClient()),
        );
    if (!updated) throw new Error("User not found");

    const previousLevel = getLevelFromXP(updated.previousXp);
    if (reason) console.log(`[XP] User ${userId} earned ${amount} XP for: ${reason}`);

    return {
        xpAwarded: amount,
        totalXP: updated.xp,
        level: updated.level,
        leveledUp: updated.level > previousLevel,
        previousLevel,
        levelTitle: LEVEL_TITLES[updated.level] || `Nível ${updated.level}`,
    };
}

/**
 * Get user's XP stats
 */
export async function getXPStats(userId: string): Promise<{
    xp: number;
    level: number;
    levelTitle: string;
    levelColor: string;
    progress: ReturnType<typeof getLevelProgress>;
    nextLevelTitle: string | null;
} | null> {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { xp: true, level: true },
    });

    if (!user) return null;

    const progress = getLevelProgress(user.xp, user.level);

    return {
        xp: user.xp,
        level: user.level,
        levelTitle: LEVEL_TITLES[user.level] || `Nível ${user.level}`,
        levelColor: LEVEL_COLORS[user.level] || "#6b7280",
        progress,
        nextLevelTitle:
            user.level < MAX_LEVEL ? LEVEL_TITLES[user.level + 1] : null,
    };
}

// src/app/api/me/achievements/route.ts
// Get user's achievements/badges, streak data, and detailed gamification stats

import type { NextRequest } from "next/server";

import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok, jsonError } from "@/lib/httpResponses";
import { getAllBadgesStatus } from "@/lib/badgeService";
import { getStreak } from "@/lib/streakService";
import { getXPStats } from "@/lib/xpService";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { prisma } from "@/lib/prisma";
import { TRAINING_TYPE_LABELS } from "@/lib/trainingTypes";
import { Prisma } from "@/generated/prisma/client";

// Muscle group badge thresholds
const MUSCLE_BADGE_THRESHOLD = 10;

async function GET_impl(req: NextRequest) {
    const { user } = await requireUser();

    // Rate limiting: 30 requests per minute per user
    const rl = await checkRateLimit({
        key: buildRateLimitKey("achievements", req, user.id),
        limit: 30,
        windowMs: 60_000,
    });

    if (!rl.ok) {
        return jsonError({
            code: "rate_limited",
            message: "Muitas requisições. Aguarde e tente novamente.",
            status: 429,
            headers: rateLimitHeaders(rl),
        });
    }

    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const activityScope = user.role === "CLIENT"
        ? Prisma.sql`c."authUserId" = ${user.id}`
        : user.role === "PROVIDER"
            ? Prisma.sql`ct."ownerId" = ${user.id}`
            : user.role === "ADMIN"
                ? Prisma.sql`TRUE`
                : Prisma.sql`FALSE`;

    // Aggregate the calendar in PostgreSQL to avoid loading every session into application memory.
    const activityQuery = prisma.$queryRaw<Array<{
        date: string;
        workoutCount: number;
        trainingTypes: string[];
    }>>(Prisma.sql`
        SELECT
            TO_CHAR(DATE_TRUNC('day', ts."completedAt" AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS "date",
            COUNT(*)::int AS "workoutCount",
            ARRAY_AGG(ct."trainingType"::text ORDER BY ts."completedAt") AS "trainingTypes"
        FROM "TrainingSession" AS ts
        INNER JOIN "ClientTask" AS ct ON ct."id" = ts."clientTaskId"
        INNER JOIN "Client" AS c ON c."id" = ct."clientId"
        WHERE ts."status" = 'COMPLETED'
            AND ts."completedAt" >= ${ninetyDaysAgo}
            AND ts."completedAt" IS NOT NULL
            AND ${activityScope}
        GROUP BY DATE_TRUNC('day', ts."completedAt" AT TIME ZONE 'UTC')
        ORDER BY DATE_TRUNC('day', ts."completedAt" AT TIME ZONE 'UTC') ASC
    `);

    // Executar todas as consultas independentes em paralelo para reduzir latência
    const [userData, streakData, badges, xpStats, activityDays] = await Promise.all([
        prisma.user.findUnique({
            where: { id: user.id },
            select: {
                workoutsCostas: true,
                workoutsPeito: true,
                workoutsPernas: true,
                workoutsOmbro: true,
                workoutsBracos: true,
                workoutsCore: true,
                streakFreezes: true,
                streakFreezeUsedAt: true,
            },
        }),
        getStreak(user.id),
        getAllBadgesStatus(user.id),
        getXPStats(user.id),
        activityQuery,
    ]);

    // Build muscle group stats
    const muscleStats = {
        costas: {
            count: userData?.workoutsCostas ?? 0,
            threshold: MUSCLE_BADGE_THRESHOLD,
            label: TRAINING_TYPE_LABELS.COSTAS,
            emoji: "🟦",
            color: "#3b82f6",
            badgeEarned: badges.some(b => b.type === "MASTER_COSTAS" && b.earned),
        },
        peito: {
            count: userData?.workoutsPeito ?? 0,
            threshold: MUSCLE_BADGE_THRESHOLD,
            label: TRAINING_TYPE_LABELS.PEITO,
            emoji: "🟥",
            color: "#ef4444",
            badgeEarned: badges.some(b => b.type === "MASTER_PEITO" && b.earned),
        },
        pernas: {
            count: userData?.workoutsPernas ?? 0,
            threshold: MUSCLE_BADGE_THRESHOLD,
            label: TRAINING_TYPE_LABELS.PERNAS,
            emoji: "🟩",
            color: "#22c55e",
            badgeEarned: badges.some(b => b.type === "MASTER_PERNAS" && b.earned),
        },
        ombro: {
            count: userData?.workoutsOmbro ?? 0,
            threshold: MUSCLE_BADGE_THRESHOLD,
            label: TRAINING_TYPE_LABELS.OMBRO,
            emoji: "🟧",
            color: "#f97316",
            badgeEarned: badges.some(b => b.type === "MASTER_OMBRO" && b.earned),
        },
        bracos: {
            count: userData?.workoutsBracos ?? 0,
            threshold: MUSCLE_BADGE_THRESHOLD,
            label: TRAINING_TYPE_LABELS.BRACOS,
            emoji: "🟪",
            color: "#a855f7",
            badgeEarned: badges.some(b => b.type === "MASTER_BRACOS" && b.earned),
        },
        core: {
            count: userData?.workoutsCore ?? 0,
            threshold: MUSCLE_BADGE_THRESHOLD,
            label: TRAINING_TYPE_LABELS.CORE,
            emoji: "🟫",
            color: "#78716c",
            badgeEarned: badges.some(b => b.type === "MASTER_CORE" && b.earned),
        },
    };

    // Calculate badge progress (badges not yet earned with progress)
    const badgeProgress = badges
        .filter(b => !b.earned)
        .map(b => {
            let current = 0;
            let target = 0;
            let progressType: "streak" | "workouts" | "muscle" | "time" | "unknown" = "unknown";

            switch (b.type) {
                case "STREAK_7":
                    current = streakData?.currentStreak ?? 0;
                    target = 7;
                    progressType = "streak";
                    break;
                case "STREAK_14":
                    current = streakData?.currentStreak ?? 0;
                    target = 14;
                    progressType = "streak";
                    break;
                case "STREAK_30":
                    current = streakData?.currentStreak ?? 0;
                    target = 30;
                    progressType = "streak";
                    break;
                case "STREAK_100":
                    current = streakData?.currentStreak ?? 0;
                    target = 100;
                    progressType = "streak";
                    break;
                case "WORKOUTS_10":
                    current = streakData?.totalWorkouts ?? 0;
                    target = 10;
                    progressType = "workouts";
                    break;
                case "WORKOUTS_50":
                    current = streakData?.totalWorkouts ?? 0;
                    target = 50;
                    progressType = "workouts";
                    break;
                case "WORKOUTS_100":
                    current = streakData?.totalWorkouts ?? 0;
                    target = 100;
                    progressType = "workouts";
                    break;
                case "MASTER_COSTAS":
                    current = userData?.workoutsCostas ?? 0;
                    target = MUSCLE_BADGE_THRESHOLD;
                    progressType = "muscle";
                    break;
                case "MASTER_PEITO":
                    current = userData?.workoutsPeito ?? 0;
                    target = MUSCLE_BADGE_THRESHOLD;
                    progressType = "muscle";
                    break;
                case "MASTER_PERNAS":
                    current = userData?.workoutsPernas ?? 0;
                    target = MUSCLE_BADGE_THRESHOLD;
                    progressType = "muscle";
                    break;
                case "MASTER_OMBRO":
                    current = userData?.workoutsOmbro ?? 0;
                    target = MUSCLE_BADGE_THRESHOLD;
                    progressType = "muscle";
                    break;
                case "MASTER_BRACOS":
                    current = userData?.workoutsBracos ?? 0;
                    target = MUSCLE_BADGE_THRESHOLD;
                    progressType = "muscle";
                    break;
                case "MASTER_CORE":
                    current = userData?.workoutsCore ?? 0;
                    target = MUSCLE_BADGE_THRESHOLD;
                    progressType = "muscle";
                    break;
                case "EARLY_BIRD":
                case "NIGHT_OWL":
                    progressType = "time";
                    target = 1;
                    break;
            }

            const percent = target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;

            return {
                type: b.type,
                info: b.info,
                current,
                target,
                percent,
                progressType,
            };
        })
        .filter(b => b.target > 0)
        .sort((a, b) => b.percent - a.percent)
        .slice(0, 6); // Top 6 closest to unlocking

    return ok({
        streak: streakData
            ? {
                current: streakData.currentStreak,
                longest: streakData.longestStreak,
                totalWorkouts: streakData.totalWorkouts,
                lastTrainingDate: streakData.lastTrainingDate,
                freezesAvailable: streakData.freezesAvailable,
            }
            : {
                current: 0,
                longest: 0,
                totalWorkouts: 0,
                lastTrainingDate: null,
                freezesAvailable: 0,
            },
        freezes: {
            available: userData?.streakFreezes ?? 0,
            lastUsedAt: userData?.streakFreezeUsedAt ?? null,
        },
        badges,
        xp: xpStats,
        muscleStats,
        activityDays,
        badgeProgress,
        stats: {
            totalBadgesEarned: badges.filter((b) => b.earned).length,
            totalBadgesAvailable: badges.length,
        },
    });
}

export const GET = apiHandler(GET_impl);

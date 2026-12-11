// src/app/api/leaderboard/route.ts
// Get leaderboard of top users by streak and workouts

import type { NextRequest } from "next/server";

import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok, jsonError } from "@/lib/httpResponses";
import { prisma } from "@/lib/prisma";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";

async function GET_impl(req: NextRequest) {
    const { user } = await requireUser();

    // Rate limiting: 30 requests per minute per user
    const rl = await checkRateLimit({
        key: buildRateLimitKey("leaderboard", req, user.id),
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

    // Get user's owner (for providers, it's themselves; for clients, get their trainer's clients)
    // For now, we get the top users globally but filtered by role

    // Executar consultas independentes em paralelo
    const [topByStreak, topByWorkouts, currentUserStats] = await Promise.all([
        prisma.user.findMany({
            where: {
                role: "CLIENT",
                currentStreak: { gt: 0 },
            },
            select: {
                id: true,
                name: true,
                image: true,
                currentStreak: true,
                longestStreak: true,
                totalWorkouts: true,
            },
            orderBy: { currentStreak: "desc" },
            take: 10,
        }),
        prisma.user.findMany({
            where: {
                role: "CLIENT",
                totalWorkouts: { gt: 0 },
            },
            select: {
                id: true,
                name: true,
                image: true,
                currentStreak: true,
                longestStreak: true,
                totalWorkouts: true,
            },
            orderBy: { totalWorkouts: "desc" },
            take: 10,
        }),
        prisma.user.findUnique({
            where: { id: user.id },
            select: {
                id: true,
                name: true,
                image: true,
                currentStreak: true,
                longestStreak: true,
                totalWorkouts: true,
            },
        }),
    ]);

    // Get current user's position in streak ranking
    const userStreakRank = topByStreak.findIndex((u) => u.id === user.id) + 1;
    const userWorkoutsRank = topByWorkouts.findIndex((u) => u.id === user.id) + 1;

    return ok({
        streakLeaderboard: topByStreak.map((u, i) => ({
            rank: i + 1,
            ...u,
            isCurrentUser: u.id === user.id,
        })),
        workoutsLeaderboard: topByWorkouts.map((u, i) => ({
            rank: i + 1,
            ...u,
            isCurrentUser: u.id === user.id,
        })),
        currentUser: {
            ...currentUserStats,
            streakRank: userStreakRank || ">10",
            workoutsRank: userWorkoutsRank || ">10",
        },
    });
}

export const GET = apiHandler(GET_impl);

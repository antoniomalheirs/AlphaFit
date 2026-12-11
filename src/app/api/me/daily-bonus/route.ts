// src/app/api/me/daily-bonus/route.ts
// Daily login bonus API - check status and claim bonus

import type { NextRequest } from "next/server";

import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok, jsonError } from "@/lib/httpResponses";
import { getDailyBonusStatus, claimDailyBonus } from "@/lib/dailyBonusService";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { assertSameOrigin } from "@/lib/csrf";

// GET - Check bonus status
async function GET_impl(req: NextRequest) {
    const { user } = await requireUser();

    // Rate limiting: 60 requests per minute
    const rl = await checkRateLimit({
        key: buildRateLimitKey("daily-bonus-status", req, user.id),
        limit: 60,
        windowMs: 60_000,
    });

    if (!rl.ok) {
        return jsonError({
            code: "rate_limited",
            message: "Muitas requisições.",
            status: 429,
            headers: rateLimitHeaders(rl),
        });
    }

    const status = await getDailyBonusStatus(user.id);

    return ok({
        streak: status.streak,
        lastClaimAt: status.lastClaimAt,
        canClaim: status.canClaim,
        nextReward: status.nextReward,
        rewards: status.rewards,
        todayIndex: status.todayIndex,
    });
}

// POST - Claim bonus
async function POST_impl(req: NextRequest) {
    const csrfError = assertSameOrigin(req);
    if (csrfError) return csrfError;
    const { user } = await requireUser();

    // Rate limiting: 10 claims per minute (prevent abuse)
    const rl = await checkRateLimit({
        key: buildRateLimitKey("daily-bonus-claim", req, user.id),
        limit: 10,
        windowMs: 60_000,
    });

    if (!rl.ok) {
        return jsonError({
            code: "rate_limited",
            message: "Muitas requisições.",
            status: 429,
            headers: rateLimitHeaders(rl),
        });
    }

    const result = await claimDailyBonus(user.id);

    if (!result.success) {
        return jsonError({
            code: "already_claimed",
            message: "Bônus já coletado hoje!",
            status: 400,
        });
    }

    return ok({
        success: true,
        xpAwarded: result.xpAwarded,
        newStreak: result.newStreak,
        isWeekComplete: result.isWeekComplete,
        totalXP: result.totalXP,
        level: result.level,
        leveledUp: result.leveledUp,
    });
}

export const GET = apiHandler(GET_impl);
export const POST = apiHandler(POST_impl);

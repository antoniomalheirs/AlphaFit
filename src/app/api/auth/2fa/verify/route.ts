// src/app/api/auth/2fa/verify/route.ts
import type { NextRequest } from "next/server";
import { z } from "zod";
import bcrypt from "bcrypt";
import { createHash } from "node:crypto";
import { apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { consumeWebLoginTOTP } from "@/lib/totpReplay";
import { logInfo, logWarn } from "@/lib/logger";
import { parseBody } from "@/lib/api-utils";
import { ok, badRequest, jsonError, unauthorized } from "@/lib/httpResponses";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";

const verifySchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
    code: z.string().length(6),
});

/**
 * POST /api/auth/2fa/verify
 * Verify 2FA code during login flow (for users with 2FA enabled)
 * This is a PUBLIC endpoint used during the login flow.
 */
async function POST_impl(req: NextRequest) {
    const parsed = await parseBody(req, verifySchema, { route: "/api/auth/2fa/verify" });
    if (parsed.errorResponse) return parsed.errorResponse;

    const { email, password, code } = parsed.data;

    const emailKey = createHash("sha256")
        .update(email.trim().toLowerCase())
        .digest("hex")
        .slice(0, 20);

    const [accountLimit, ipLimit] = await Promise.all([
        checkRateLimit({
            key: `two-factor-verify:account:${emailKey}`,
            limit: 10,
            windowMs: 15 * 60_000,
        }),
        checkRateLimit({
            key: buildRateLimitKey("two-factor-verify", req),
            limit: 40,
            windowMs: 15 * 60_000,
        }),
    ]);

    const blockedLimit = !accountLimit.ok
        ? accountLimit
        : !ipLimit.ok
            ? ipLimit
            : null;

    if (blockedLimit) {
        const unavailable = blockedLimit.backend === "unavailable";
        return jsonError({
            code: unavailable ? "rate_limiter_unavailable" : "rate_limited",
            message: unavailable
                ? "Autenticação temporariamente indisponível. Tente novamente mais tarde."
                : "Muitas tentativas. Tente novamente mais tarde.",
            status: unavailable ? 503 : 429,
            headers: { ...rateLimitHeaders(blockedLimit) },
        });
    }

    // Find user and verify password
    const user = await prisma.user.findUnique({
        where: { email },
        select: {
            id: true,
            passwordHash: true,
            twoFactorEnabled: true,
            twoFactorSecret: true,
        },
    });

    if (!user || !user.passwordHash) {
        return unauthorized("Invalid credentials");
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
        return unauthorized("Invalid credentials");
    }

    // Verify 2FA code
    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
        return badRequest("2FA is not enabled for this account");
    }

    const codeResult = await consumeWebLoginTOTP(user.id, user.twoFactorSecret, code);
    if (codeResult === "unavailable") {
        return jsonError({
            code: "rate_limiter_unavailable",
            message: "Autenticação temporariamente indisponível. Tente novamente mais tarde.",
            status: 503,
        });
    }
    if (codeResult !== "accepted") {
        logWarn("auth.2fa.invalid_or_replayed_code", { userId: user.id, reason: codeResult });
        return unauthorized("Invalid 2FA code");
    }

    logInfo("auth.2fa.verified", { userId: user.id });

    // Return success - the client will now call NextAuth signIn with a special flag
    return ok({
        success: true,
        verified: true,
    });
}

export const POST = apiHandler(POST_impl);

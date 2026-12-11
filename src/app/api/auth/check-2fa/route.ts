// src/app/api/auth/check-2fa/route.ts
import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiHandler } from "@/lib/api-handler";
import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/httpResponses";
import { parseBody } from "@/lib/api-utils";
import { createHash } from "node:crypto";
import { buildRateLimitKey, checkRateLimit } from "@/lib/rateLimit";
import bcrypt from "bcrypt";

const checkSchema = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(256),
});
// Valid bcrypt hash used to keep the lookup-miss path close to the normal compare cost.
const DUMMY_PASSWORD_HASH = "$2b$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";

/**
 * POST /api/auth/check-2fa
 * Determine whether a valid credential pair needs the second factor.
 * This is a PUBLIC endpoint used during the login flow.
 */
async function POST_impl(req: NextRequest) {
    const parsed = await parseBody(req, checkSchema, { route: "/api/auth/check-2fa" });
    if (parsed.errorResponse) {
        return ok({ requires2FA: false });
    }

    const email = parsed.data.email.toLowerCase();

    const emailKey = createHash("sha256")
        .update(email.trim().toLowerCase())
        .digest("hex")
        .slice(0, 20);

    const [accountLimit, ipLimit] = await Promise.all([
        checkRateLimit({
            key: `two-factor-check:account:${emailKey}`,
            limit: 20,
            windowMs: 15 * 60_000,
        }),
        checkRateLimit({
            key: buildRateLimitKey("two-factor-check", req),
            limit: 60,
            windowMs: 15 * 60_000,
        }),
    ]);

    if (!accountLimit.ok || !ipLimit.ok) {
        return ok({ requires2FA: false });
    }

    const user = await prisma.user.findUnique({
        where: { email },
        select: { passwordHash: true, twoFactorEnabled: true, twoFactorSecret: true },
    });
    const passwordMatches = await bcrypt.compare(
        parsed.data.password,
        user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    return ok({
        requires2FA: passwordMatches && user?.twoFactorEnabled === true && Boolean(user.twoFactorSecret),
    });
}

export const POST = apiHandler(POST_impl);

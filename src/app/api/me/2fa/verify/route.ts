// src/app/api/me/2fa/verify/route.ts
import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { verifyTOTP } from "@/lib/totp";
import { logInfo, logWarn } from "@/lib/logger";
import { parseBody } from "@/lib/api-utils";
import { ok, badRequest } from "@/lib/httpResponses";
import { guardAccountMutation } from "@/lib/accountMutationGuard";

const verifySchema = z.object({
    code: z.string().length(6, "Invalid verification code"),
});

/**
 * POST /api/me/2fa/verify
 * Verify TOTP code and enable 2FA
 */
async function POST_impl(req: NextRequest) {
    const { user } = await requireUser();
    const guardError = await guardAccountMutation(req, user.id, "account-2fa-verify", {
        limit: 5,
        windowMs: 60_000,
    });
    if (guardError) return guardError;

    const parsed = await parseBody(req, verifySchema, { route: "/api/me/2fa/verify" });
    if (parsed.errorResponse) return parsed.errorResponse;

    const { code } = parsed.data;

    // Get user's secret
    const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { twoFactorSecret: true, twoFactorEnabled: true },
    });

    if (!dbUser || !dbUser.twoFactorSecret) {
        return badRequest("2FA setup not initiated. Please start setup first.");
    }

    if (dbUser.twoFactorEnabled) {
        return badRequest("2FA is already enabled");
    }

    // Verify the code
    const isValid = verifyTOTP(dbUser.twoFactorSecret, code);

    if (!isValid) {
        logWarn("2fa.verify.invalid_code", { userId: user.id });
        return badRequest("Invalid verification code. Please try again.");
    }

    // Enable 2FA
    const updateResult = await prisma.user.updateMany({
        where: {
            id: user.id,
            twoFactorEnabled: false,
            twoFactorSecret: dbUser.twoFactorSecret,
        },
        data: { twoFactorEnabled: true },
    });
    if (updateResult.count !== 1) {
        return badRequest("A configuração de 2FA foi alterada. Gere um novo código e tente novamente.");
    }

    logInfo("2fa.enabled", { userId: user.id });

    return ok({
        success: true,
        message: "2FA has been enabled successfully!",
    });
}

export const POST = apiHandler(POST_impl);

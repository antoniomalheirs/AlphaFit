// src/app/api/me/2fa/disable/route.ts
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

const disableSchema = z.object({
    code: z.string().length(6, "Verification code required to disable 2FA"),
});

/**
 * DELETE /api/me/2fa/disable
 * Disable 2FA (requires current TOTP code for security)
 */
async function DELETE_impl(req: NextRequest) {
    const { user } = await requireUser();
    const guardError = await guardAccountMutation(req, user.id, "account-2fa-disable", {
        limit: 5,
        windowMs: 60_000,
    });
    if (guardError) return guardError;

    const parsed = await parseBody(req, disableSchema, { route: "/api/me/2fa/disable" });
    if (parsed.errorResponse) return parsed.errorResponse;

    const { code } = parsed.data;

    // Get user's 2FA status
    const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { twoFactorSecret: true, twoFactorEnabled: true },
    });

    if (!dbUser || !dbUser.twoFactorEnabled || !dbUser.twoFactorSecret) {
        return badRequest("2FA is not enabled");
    }

    // Verify the code before disabling
    const isValid = verifyTOTP(dbUser.twoFactorSecret, code);

    if (!isValid) {
        logWarn("2fa.disable.invalid_code", { userId: user.id });
        return badRequest("Invalid verification code");
    }

    // Disable 2FA
    const updateResult = await prisma.user.updateMany({
        where: {
            id: user.id,
            twoFactorEnabled: true,
            twoFactorSecret: dbUser.twoFactorSecret,
        },
        data: {
            twoFactorEnabled: false,
            twoFactorSecret: null,
        },
    });
    if (updateResult.count !== 1) {
        return badRequest("A configuração de 2FA foi alterada. Atualize a página e tente novamente.");
    }

    logInfo("2fa.disabled", { userId: user.id });

    return ok({
        success: true,
        message: "2FA has been disabled",
    });
}

export const DELETE = apiHandler(DELETE_impl);

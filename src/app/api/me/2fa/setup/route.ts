// src/app/api/me/2fa/setup/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { prisma } from "@/lib/prisma";
import { generateTOTPSecret, generateQRCode } from "@/lib/totp";
import { encryptTotpSecret } from "@/lib/totpSecret";
import { logInfo } from "@/lib/logger";
import { ok, badRequest, notFound, conflict } from "@/lib/httpResponses";
import { guardAccountMutation } from "@/lib/accountMutationGuard";

/**
 * POST /api/me/2fa/setup
 * Generate TOTP secret and QR code for setup
 */
async function POST_impl(req: Request) {
    const { user } = await requireUser();
    const guardError = await guardAccountMutation(req, user.id, "account-2fa-setup", {
        limit: 3,
        windowMs: 15 * 60_000,
    });
    if (guardError) return guardError;

    // Check if 2FA is already enabled
    const dbUser = await prisma.user.findUnique({
        where: { id: user.id },
        select: { email: true, twoFactorEnabled: true, twoFactorSecret: true },
    });

    if (!dbUser) {
        return notFound("User not found");
    }

    if (dbUser.twoFactorEnabled) {
        return badRequest("2FA is already enabled");
    }

    // Generate new secret
    const { secret, uri } = generateTOTPSecret(dbUser.email);

    const qrCode = await generateQRCode(uri);
    const updateResult = await prisma.user.updateMany({
        where: {
            id: user.id,
            twoFactorEnabled: false,
            twoFactorSecret: dbUser.twoFactorSecret,
        },
        data: { twoFactorSecret: encryptTotpSecret(secret) },
    });
    if (updateResult.count !== 1) {
        return conflict("A configuração de 2FA foi alterada por outra solicitação. Tente novamente.");
    }

    logInfo("2fa.setup.initiated", { userId: user.id });

    return ok({
        success: true,
        qrCode,
        secret, // Allow manual entry if QR code doesn't work
    });
}

export const POST = apiHandler(POST_impl);

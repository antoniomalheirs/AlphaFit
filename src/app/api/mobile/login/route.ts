import { NextRequest } from "next/server";
import { z } from "zod";
import bcrypt from "bcrypt";
import { encode } from "next-auth/jwt";
import { prisma } from "@/lib/prisma";
import { jsonError, ok } from "@/lib/httpResponses";
import { buildRateLimitKey, checkRateLimit, rateLimitHeaders } from "@/lib/rateLimit";
import { logInfo } from "@/lib/logger";
import { consumeWebLoginTOTP } from "@/lib/totpReplay";
import { parseBody } from "@/lib/api-utils";

const mobileLoginSchema = z.object({
    email: z.string().email().max(254),
    password: z.string().min(1).max(256),
    tfaCode: z.string().regex(/^\d{6}$/).optional(),
});

export async function POST(req: NextRequest) {
    try {
        // Apply an IP-level limit before reading attacker-controlled JSON.
        const ipLimit = await checkRateLimit({
            key: buildRateLimitKey("mobile-login", req, "pre-body"),
            limit: 60,
            windowMs: 15 * 60_000,
        });
        if (!ipLimit.ok) {
            return jsonError({
                code: "rate_limited",
                message: "Muitas tentativas. Tente novamente mais tarde.",
                status: 429,
                headers: rateLimitHeaders(ipLimit),
            });
        }

        const { data, errorResponse } = await parseBody(req, mobileLoginSchema, {
            route: "/api/mobile/login",
            maxBytes: 16 * 1024,
        });
        if (errorResponse) return errorResponse;

        const { email, password, tfaCode } = data;

        // Rate Limit (Strict for login)
        const rateKey = buildRateLimitKey("mobile-login", req, email);
        const rl = await checkRateLimit({ key: rateKey, limit: 10, windowMs: 15 * 60_000 });

        if (!rl.ok) {
            return jsonError({
                code: "rate_limited",
                message: "Muitas tentativas. Tente novamente mais tarde.",
                status: 429,
                headers: rateLimitHeaders(rl)
            });
        }

        const user = await prisma.user.findUnique({
            where: { email },
            select: {
                id: true,
                email: true,
                name: true,
                image: true,
                role: true,
                passwordHash: true,
                twoFactorEnabled: true,
                twoFactorSecret: true,
            },
        });

        if (!user || !user.passwordHash) {
            // Fake delay to prevent timing attacks
            await new Promise(r => setTimeout(r, 500 + Math.random() * 500));
            return jsonError({
                code: "invalid_credentials",
                message: "Credenciais inválidas",
                status: 401
            });
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);

        if (!isValid) {
            return jsonError({
                code: "invalid_credentials",
                message: "Credenciais inválidas",
                status: 401
            });
        }

        // ============================================
        // 2FA VERIFICATION
        // ============================================
        if (user.twoFactorEnabled && user.twoFactorSecret) {
            if (!tfaCode) {
                return jsonError({
                    code: "2fa_required",
                    message: "Autenticação de dois fatores necessária",
                    status: 401 // Using 401 to signal auth requirement
                });
            }

            const codeResult = await consumeWebLoginTOTP(user.id, user.twoFactorSecret, tfaCode);
            if (codeResult === "unavailable") {
                return jsonError({
                    code: "rate_limiter_unavailable",
                    message: "Autenticação temporariamente indisponível. Tente novamente mais tarde.",
                    status: 503,
                });
            }
            if (codeResult !== "accepted") {
                return jsonError({
                    code: "2fa_invalid",
                    message: "Código 2FA inválido",
                    status: 401
                });
            }
        }
        // ============================================

        // Generate sessionId exactly like NextAuth does for web sessions
        const sessionId = globalThis.crypto.randomUUID();

        // Generate JWT compatible with NextAuth
        // We strictly use the same secret so that theoretically we could share verification logic
        const secret = process.env.NEXTAUTH_SECRET;
        if (!secret) throw new Error("NEXTAUTH_SECRET not set");

        const token = await encode({
            token: {
                sub: user.id,
                email: user.email,
                name: user.name,
                picture: user.image,
                role: user.role,
                sessionId: sessionId,
                isMobile: true
            },
            secret,
        });

        // ============================================
        // SESSION TRACKING (NEW)
        // ============================================
        const userAgent = req.headers.get("user-agent") || "Mobile App";
        try {
            await prisma.userSession.create({
                data: {
                    userId: user.id,
                    sessionToken: sessionId, // Store the UUID, matching Web sessions
                    ipAddress: req.headers.get("x-forwarded-for") || "unknown",
                    userAgent: userAgent,
                    deviceName: "Android App",
                    isRevoked: false
                }
            });
            logInfo("mobile.login.session_created", { userId: user.id, sessionId });
        } catch (sessionError) {
            console.error("Failed to create user session record", sessionError);
            return jsonError({
                code: "session_unavailable",
                message: "Não foi possível iniciar a sessão. Tente novamente mais tarde.",
                status: 503,
            });
        }

        logInfo("mobile.login.success", { userId: user.id, email: user.email });

        return ok({
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                image: user.image
            }
        });

    } catch (error) {
        console.error("Mobile login error:", error);
        return jsonError({
            code: "internal_error",
            message: "Erro interno no servidor",
            status: 500
        });
    }
}

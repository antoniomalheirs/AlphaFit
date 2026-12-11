// src/app/api/me/sessions/route.ts
import type { NextRequest } from "next/server";
import { decode, getToken } from "next-auth/jwt";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { getUserSessions, revokeAllOtherSessions } from "@/lib/sessionManager";
import { logInfo } from "@/lib/logger";
import { ok, badRequest } from "@/lib/httpResponses";
import { assertSameOrigin } from "@/lib/csrf";

async function getCurrentSessionId(req: NextRequest): Promise<string | undefined> {
    const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    const secret = process.env.NEXTAUTH_SECRET;

    if (bearer && secret) {
        try {
            const decoded = await decode({ token: bearer, secret });
            return typeof decoded?.sessionId === "string" ? decoded.sessionId : undefined;
        } catch {
            return undefined;
        }
    }

    const token = await getToken({ req, secret });
    return typeof (token as { sessionId?: unknown } | null)?.sessionId === "string"
        ? (token as { sessionId: string }).sessionId
        : undefined;
}

/**
 * GET /api/me/sessions
 * List all active sessions for current user
 */
async function GET_impl(req: NextRequest) {
    const { user } = await requireUser();

    const [sessions, currentSessionId] = await Promise.all([
        getUserSessions(user.id),
        getCurrentSessionId(req),
    ]);

    const sessionsWithCurrent = sessions.map((s: { id: string; sessionToken: string; ipAddress: string | null; userAgent: string | null; deviceName: string | null; lastActive: Date; createdAt: Date }) => ({
        ...s,
        isCurrent: s.sessionToken === currentSessionId,
        // Don't expose full session token to client
        sessionToken: undefined,
    }));

    return ok({ sessions: sessionsWithCurrent });
}

/**
 * DELETE /api/me/sessions
 * Revoke all sessions except current
 */
async function DELETE_impl(req: NextRequest) {
    const csrfError = assertSameOrigin(req);
    if (csrfError) return csrfError;
    const { user } = await requireUser();

    const currentSessionId = await getCurrentSessionId(req);

    if (!currentSessionId) {
        return badRequest("No current session found");
    }

    const count = await revokeAllOtherSessions(user.id, currentSessionId);

    logInfo("api.sessions.revoke_all", {
        userId: user.id,
        revokedCount: count
    });

    return ok({
        success: true,
        revokedCount: count,
        message: `${count} sessão(ões) revogada(s)`
    });
}

export const GET = apiHandler(GET_impl);
export const DELETE = apiHandler(DELETE_impl);

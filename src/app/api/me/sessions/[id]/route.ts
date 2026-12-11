// src/app/api/me/sessions/[id]/route.ts
import type { NextRequest } from "next/server";
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { revokeSession } from "@/lib/sessionManager";
import { logInfo } from "@/lib/logger";
import { ok, badRequest, notFound } from "@/lib/httpResponses";
import { assertSameOrigin } from "@/lib/csrf";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * DELETE /api/me/sessions/[id]
 * Revoke a specific session
 */
async function DELETE_impl(req: NextRequest, { params }: RouteParams) {
    const csrfError = assertSameOrigin(req);
    if (csrfError) return csrfError;
    const { user } = await requireUser();

    const { id: sessionId } = await params;

    if (!sessionId) {
        return badRequest("Session ID required");
    }

    const success = await revokeSession(sessionId, user.id);

    if (!success) {
        return notFound("Session not found or already revoked");
    }

    logInfo("api.sessions.revoke", {
        userId: user.id,
        revokedSessionId: sessionId
    });

    return ok({
        success: true,
        message: "Sessão revogada com sucesso"
    });
}

export const DELETE = apiHandler(DELETE_impl);

import { apiHandler } from "@/lib/api-handler";
import { ok, notFound, badRequest } from "@/lib/httpResponses";
import { parseBody } from "@/lib/api-utils";
import { assertSameOrigin } from "@/lib/csrf";
import { requireUser } from "@/lib/authz";
import { sessionUpdateSchema, sessionCompleteSchema } from "@/lib/schemas";
import { createRequestContext } from "@/lib/requestContext";
import { recordAuditLog } from "@/lib/audit";
import {
    getSessionById,
    updateSession,
    completeSession,
    deleteSession,
} from "@/features/training-sessions/server/trainingSessionService";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * /api/training-sessions/[id]
 * - GET: busca uma sessão específica
 * - PUT: atualiza uma sessão
 * - DELETE: remove uma sessão
 */

export const GET = apiHandler(async (req: Request, { params }: RouteParams) => {
    const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);
    const ctx = createRequestContext(req);
    const { id } = await params;

    const sessionId = Number(id);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return badRequest("ID inválido");
    }

    const session = await getSessionById(sessionId, user.id, user.role);

    if (!session) {
        return notFound("Sessão não encontrada");
    }

    return ok(session, { requestId: ctx.requestId });
});

export const PUT = apiHandler(async (req: Request, { params }: RouteParams) => {
    const csrfError = assertSameOrigin(req);
    if (csrfError) return csrfError;

    const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);
    const ctx = createRequestContext(req);
    const { id } = await params;

    const sessionId = Number(id);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return badRequest("ID inválido");
    }

    // Verificar se é uma operação de "complete" (cliente marcando como feito)
    const url = new URL(req.url);
    const isComplete = url.searchParams.get("action") === "complete";

    const schema = isComplete ? sessionCompleteSchema : sessionUpdateSchema;
    const parsed = await parseBody(req, schema);
    if (parsed.errorResponse) return parsed.errorResponse;
    const data = parsed.data;

    let response;

    if (isComplete) {
        const { session, gamification } = await completeSession(
            sessionId,
            {
                durationMinutes: data.durationMinutes,
                notes: data.notes,
            },
            user.id,
            user.role
        );

        response = gamification
            ? { ...session, gamification }
            : session;
    } else {
        response = await updateSession(sessionId, data, user.id, user.role);
    }

    // Audit log
    await recordAuditLog({
        action: isComplete ? "TRAINING_SESSION_COMPLETE" : "TRAINING_SESSION_UPDATE",
        actorId: user.id,
        actorRole: user.role,
        targetType: "TRAINING_SESSION",
        targetId: sessionId,
        requestId: ctx.requestId,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        metadata: {
            action: isComplete ? "complete" : "update",
            result: "OK",
        },
    });

    return ok(response, { requestId: ctx.requestId });
});

export const DELETE = apiHandler(async (req: Request, { params }: RouteParams) => {
    const csrfError = assertSameOrigin(req);
    if (csrfError) return csrfError;

    const { user } = await requireUser(["ADMIN", "PROVIDER"]);
    const ctx = createRequestContext(req);
    const { id } = await params;

    const sessionId = Number(id);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return badRequest("ID inválido");
    }

    await deleteSession(sessionId, user.id, user.role as "ADMIN" | "PROVIDER");

    // Audit log
    await recordAuditLog({
        action: "TRAINING_SESSION_DELETE",
        actorId: user.id,
        actorRole: user.role,
        targetType: "TRAINING_SESSION",
        targetId: sessionId,
        requestId: ctx.requestId,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        metadata: { result: "OK" },
    });

    return ok({ deleted: true }, { requestId: ctx.requestId });
});

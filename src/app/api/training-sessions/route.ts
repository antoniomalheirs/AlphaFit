import { apiHandler } from "@/lib/api-handler";
import { ok, created, badRequest } from "@/lib/httpResponses";
import { parseBody } from "@/lib/api-utils";
import { assertSameOrigin } from "@/lib/csrf";
import { requireUser } from "@/lib/authz";
import { sessionCreateSchema } from "@/lib/schemas";
import { createRequestContext } from "@/lib/requestContext";
import { recordAuditLog } from "@/lib/audit";
import {
    listSessionsForPeriod,
    createSession,
} from "@/features/training-sessions/server/trainingSessionService";
import { SessionStatus } from "@/generated/prisma/client";

const MAX_SESSION_RANGE_DAYS = 93;
const MAX_SESSION_RESULTS = 5000;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoDate(value: string): Date | null {
    if (!ISO_DATE.test(value)) return null;
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

/**
 * /api/training-sessions
 * - GET: lista sessões de treino (calendário) — suporta filtros por data e cliente
 * - POST: cria nova sessão de treino
 */

export const GET = apiHandler(async (req: Request) => {
    const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);
    const ctx = createRequestContext(req);

    const { searchParams } = new URL(req.url);

    // Parse query params
    const startDateStr = searchParams.get("startDate");
    const endDateStr = searchParams.get("endDate");
    const clientIdStr = searchParams.get("clientId");
    const rawStatuses = searchParams.getAll("status");

    if (!startDateStr || !endDateStr) {
        return badRequest("startDate e endDate são obrigatórios");
    }

    const startDate = parseIsoDate(startDateStr);
    const endDate = parseIsoDate(endDateStr);
    if (!startDate || !endDate) {
        return badRequest("Datas inválidas. Use datas reais no formato YYYY-MM-DD");
    }
    const rangeDays = (endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000);
    if (rangeDays < 0 || rangeDays >= MAX_SESSION_RANGE_DAYS) {
        return badRequest(`O período deve ser válido e ter no máximo ${MAX_SESSION_RANGE_DAYS} dias.`);
    }
    const inclusiveEndDate = new Date(endDate);
    inclusiveEndDate.setUTCHours(23, 59, 59, 999);

    const validStatuses = new Set<string>(Object.values(SessionStatus));
    if (rawStatuses.some(status => !validStatuses.has(status))) {
        return badRequest("status inválido");
    }
    const statusFilter = rawStatuses as SessionStatus[];

    const clientId = clientIdStr === null ? undefined : Number(clientIdStr);
    if (clientIdStr !== null && (!Number.isSafeInteger(clientId) || (clientId ?? 0) <= 0)) {
        return badRequest("clientId inválido");
    }

    const sessions = await listSessionsForPeriod({
        userId: user.id,
        userRole: user.role as "ADMIN" | "PROVIDER" | "CLIENT",
        startDate,
        endDate: inclusiveEndDate,
        clientId,
        statusFilter: statusFilter.length > 0 ? statusFilter : undefined,
    });

    if (sessions.length > MAX_SESSION_RESULTS) {
        return badRequest(`O período excede ${MAX_SESSION_RESULTS} sessões. Reduza o intervalo ou use filtros.`);
    }

    return ok(sessions, { requestId: ctx.requestId });
});

export const POST = apiHandler(async (req: Request) => {
    const csrfError = assertSameOrigin(req);
    if (csrfError) return csrfError;

    const { user } = await requireUser(["ADMIN", "PROVIDER"]);
    const ctx = createRequestContext(req);

    const parsed = await parseBody(req, sessionCreateSchema);
    if (parsed.errorResponse) return parsed.errorResponse;
    const data = parsed.data;

    const session = await createSession(
        {
            clientTaskId: data.clientTaskId,
            scheduledAt: data.scheduledAt,
            notes: data.notes,
        },
        user.id,
        user.role as "ADMIN" | "PROVIDER"
    );

    // Audit log
    await recordAuditLog({
        action: "TRAINING_SESSION_CREATE",
        actorId: user.id,
        actorRole: user.role,
        targetType: "TRAINING_SESSION",
        targetId: session.id,
        requestId: ctx.requestId,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        metadata: {
            clientTaskId: data.clientTaskId,
            scheduledAt: data.scheduledAt.toISOString(),
            result: "OK",
        },
    });

    return created(session, { requestId: ctx.requestId });
});

// src/app/api/training-sessions/sync/route.ts
// API para sincronizar sessões de treino com alterações nos dias de treino da tarefa

import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { ok, badRequest } from "@/lib/httpResponses";
import { assertSameOrigin } from "@/lib/csrf";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { recordAuditLog } from "@/lib/audit";
import { parseBody } from "@/lib/api-utils";
import { z } from "zod";

const MAX_SYNC_SESSIONS = 5000;
const syncSchema = z.object({
    taskId: z.coerce.number().int().positive(),
    action: z.enum(["preview", "confirm"]),
    newDaysOfWeek: z.array(z.enum(["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"])).max(7),
}).strict();

// Mapeamento de dia da semana para número (0=domingo, 1=segunda, etc.)
const DAY_TO_NUMBER: Record<string, number> = {
    SUNDAY: 0,
    MONDAY: 1,
    TUESDAY: 2,
    WEDNESDAY: 3,
    THURSDAY: 4,
    FRIDAY: 5,
    SATURDAY: 6,
};

/**
 * POST /api/training-sessions/sync
 * Sincroniza sessões futuras de uma tarefa com os novos dias de treino
 * 
 * Body:
 * - taskId: ID da tarefa (obrigatório)
 * - action: "preview" | "confirm" (obrigatório)
 * - newDaysOfWeek: array de dias (ex: ["MONDAY", "WEDNESDAY", "FRIDAY"])
 * 
 * Preview: retorna quantas sessões serão afetadas
 * Confirm: cancela sessões em dias que não estão mais na lista e cria novas
 */
export const POST = apiHandler(async (req: Request) => {
    const csrfError = assertSameOrigin(req);
    if (csrfError) return csrfError;

    const { user } = await requireUser(["ADMIN", "PROVIDER"]);
    const ctx = createRequestContext(req);

    const parsed = await parseBody(req, syncSchema, { maxBytes: 64 * 1024 });
    if (parsed.errorResponse) return parsed.errorResponse;
    const { taskId, action, newDaysOfWeek } = parsed.data;

    // Buscar a tarefa
    const task = await prisma.clientTask.findFirst({
        where: {
            id: taskId,
            ...(user.role === "PROVIDER" && { ownerId: user.id }),
        },
        select: {
            id: true,
            title: true,
            daysOfWeek: true,
            client: { select: { name: true } },
        },
    });

    if (!task) {
        return badRequest("Tarefa não encontrada");
    }

    // Data de hoje (para não afetar sessões passadas)
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Buscar sessões futuras SCHEDULED
    const futureSessions = await prisma.trainingSession.findMany({
        where: {
            clientTaskId: taskId,
            status: "SCHEDULED",
            scheduledAt: { gte: today },
        },
        select: {
            id: true,
            scheduledAt: true,
        },
        orderBy: { scheduledAt: "asc" },
        take: MAX_SYNC_SESSIONS + 1,
    });

    if (futureSessions.length > MAX_SYNC_SESSIONS) {
        return badRequest(`A tarefa excede o limite de ${MAX_SYNC_SESSIONS} sessões futuras; reduza o intervalo e tente novamente`);
    }

    // Converter novos dias para Set de números
    const newDaysSet = new Set(newDaysOfWeek.map(d => DAY_TO_NUMBER[d]));

    // Classificar sessões
    const sessionsToCancel: typeof futureSessions = [];
    const sessionsToKeep: typeof futureSessions = [];

    for (const session of futureSessions) {
        const dayOfWeek = session.scheduledAt.getDay();
        if (newDaysSet.has(dayOfWeek)) {
            sessionsToKeep.push(session);
        } else {
            sessionsToCancel.push(session);
        }
    }

    if (action === "preview") {
        return ok({
            preview: true,
            taskId,
            taskTitle: task.title,
            clientName: task.client?.name,
            futureSessions: futureSessions.length,
            toCancel: sessionsToCancel.length,
            toKeep: sessionsToKeep.length,
            cancelDetails: sessionsToCancel.map(s => ({
                id: s.id,
                date: s.scheduledAt.toISOString().slice(0, 10),
            })),
        }, { requestId: ctx.requestId });
    }

    // Confirmar: DELETAR sessões em dias removidos
    if (sessionsToCancel.length > 0) {
        await prisma.trainingSession.deleteMany({
            where: {
                id: { in: sessionsToCancel.map(s => s.id) },
            },
        });
    }

    // Audit log
    await recordAuditLog({
        action: "TRAINING_SESSIONS_SYNC",
        actorId: user.id,
        actorRole: user.role,
        targetType: "TRAINING_SESSION",
        targetId: taskId,
        requestId: ctx.requestId,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        metadata: {
            taskId,
            deleted: sessionsToCancel.length,
            kept: sessionsToKeep.length,
            newDaysOfWeek,
        },
    });

    return ok({
        message: `Sincronização concluída: ${sessionsToCancel.length} sessões excluídas, ${sessionsToKeep.length} mantidas`,
        deleted: sessionsToCancel.length,
        kept: sessionsToKeep.length,
    }, { requestId: ctx.requestId });
});

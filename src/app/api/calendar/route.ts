import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { ok, badRequest } from "@/lib/httpResponses";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";

/**
 * /api/calendar
 * - GET: busca sessões agrupadas por data para exibição no calendário
 * 
 * Query params:
 * - startDate: YYYY-MM-DD (obrigatório)
 * - endDate: YYYY-MM-DD (obrigatório)
 * - clientId: número (opcional, para providers)
 * - view: "month" | "week" | "day" (opcional, default: month)
 */

type DaySummary = {
    date: string; // YYYY-MM-DD
    sessions: Array<{
        id: number;
        scheduledAt: string;
        status: string;
        clientTaskId: number;
        taskTitle: string;
        trainingType: string;
        clientName?: string;
        clientId?: number;
        durationMinutes: number | null;
        exercises?: Array<{
            id: number;
            name: string;
            sets: number;
            reps: string;
            templateName?: string;
        }>;
    }>;
    totalSessions: number;
    completedCount: number;
    scheduledCount: number;
};

export const GET = apiHandler(async (req: Request) => {
    const { user } = await requireUser(["ADMIN", "PROVIDER", "CLIENT"]);
    const ctx = createRequestContext(req);

    const { searchParams } = new URL(req.url);

    const startDateStr = searchParams.get("startDate");
    const endDateStr = searchParams.get("endDate");
    const clientIdStr = searchParams.get("clientId");

    if (!startDateStr || !endDateStr) {
        return badRequest("startDate e endDate são obrigatórios (formato: YYYY-MM-DD)");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDateStr) || !/^\d{4}-\d{2}-\d{2}$/.test(endDateStr)) {
        return badRequest("Formato de data inválido. Use YYYY-MM-DD");
    }

    // Parse das datas
    const startDate = new Date(startDateStr + "T00:00:00.000Z");
    const endDate = new Date(endDateStr + "T23:59:59.999Z");

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        return badRequest("Formato de data inválido. Use YYYY-MM-DD");
    }
    if (startDate.toISOString().slice(0, 10) !== startDateStr || endDate.toISOString().slice(0, 10) !== endDateStr) {
        return badRequest("Data inválida. Use datas reais no formato YYYY-MM-DD");
    }
    if (startDate > endDate || endDate.getTime() - startDate.getTime() >= 93 * 24 * 60 * 60 * 1000) {
        return badRequest("O período deve ser válido e ter no máximo 93 dias.");
    }

    // Construir where clause baseado no role
    let taskWhere: Record<string, unknown> = {};

    if (user.role === "PROVIDER") {
        taskWhere = { ownerId: user.id };
        if (clientIdStr) {
            const clientId = Number(clientIdStr);
            if (!Number.isInteger(clientId) || clientId <= 0) {
                return badRequest("clientId inválido");
            }
            taskWhere.clientId = clientId;
        }
    } else if (user.role === "CLIENT") {
        taskWhere = { client: { authUserId: user.id } };
    } else if (user.role === "ADMIN") {
        if (clientIdStr) {
            const clientId = Number(clientIdStr);
            if (!Number.isInteger(clientId) || clientId <= 0) return badRequest("clientId inválido");
            taskWhere.clientId = clientId;
        }
    }

    // Buscar todas as sessões no período
    const maxSessions = 5000;
    const sessions = await prisma.trainingSession.findMany({
        where: {
            scheduledAt: {
                gte: startDate,
                lte: endDate,
            },
            clientTask: taskWhere,
        },
        select: {
            id: true,
            scheduledAt: true,
            status: true,
            clientTaskId: true,
            durationMinutes: true,
            clientTask: {
                select: {
                    id: true,
                    title: true,
                    trainingType: true,
                    client: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                },
            },
        },
        orderBy: { scheduledAt: "asc" },
        take: maxSessions + 1,
    });
    if (sessions.length > maxSessions) {
        return badRequest("Há muitas sessões neste período. Reduza o intervalo de datas.");
    }

    // Agrupar por data
    const dayMap = new Map<string, DaySummary>();
    let completed = 0;
    let scheduled = 0;
    let skipped = 0;
    let cancelled = 0;

    for (const session of sessions) {
        const dateKey = session.scheduledAt.toISOString().split("T")[0]; // YYYY-MM-DD

        if (!dayMap.has(dateKey)) {
            dayMap.set(dateKey, {
                date: dateKey,
                sessions: [],
                totalSessions: 0,
                completedCount: 0,
                scheduledCount: 0,
            });
        }

        const day = dayMap.get(dateKey)!;
        day.sessions.push({
            id: session.id,
            scheduledAt: session.scheduledAt.toISOString(),
            status: session.status,
            clientTaskId: session.clientTaskId,
            taskTitle: session.clientTask.title,
            trainingType: session.clientTask.trainingType,
            clientName: session.clientTask.client?.name,
            clientId: session.clientTask.client?.id,
            durationMinutes: session.durationMinutes,
        });

        day.totalSessions++;
        if (session.status === "COMPLETED") {
            day.completedCount++;
            completed++;
        } else if (session.status === "SCHEDULED") {
            day.scheduledCount++;
            scheduled++;
        } else if (session.status === "SKIPPED") {
            skipped++;
        } else if (session.status === "CANCELLED") {
            cancelled++;
        }
    }

    // Converter para array ordenado
    const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // Calcular resumo geral com métricas de aderência
    const total = sessions.length;

    // Taxa de aderência: completados / (completados + pulados + cancelados)
    const finishedSessions = completed + skipped + cancelled;
    const adherenceRate = finishedSessions > 0
        ? Math.round((completed / finishedSessions) * 100)
        : (scheduled > 0 ? 0 : 100);

    const summary = {
        total,
        completed,
        scheduled,
        skipped,
        cancelled,
        adherenceRate,
        period: {
            start: startDateStr,
            end: endDateStr,
        },
    };

    return ok({ days, summary }, { requestId: ctx.requestId });
});

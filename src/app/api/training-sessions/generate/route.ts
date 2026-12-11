// src/app/api/training-sessions/generate/route.ts
// API para gerar sessões de treino automaticamente baseado nas ClientTasks

import { prisma } from "@/lib/prisma";
import { apiHandler } from "@/lib/api-handler";
import { badRequest, ok } from "@/lib/httpResponses";
import { assertSameOrigin } from "@/lib/csrf";
import { requireUser } from "@/lib/authz";
import { createRequestContext } from "@/lib/requestContext";
import { recordAuditLog } from "@/lib/audit";
import { parseBody } from "@/lib/api-utils";
import { z } from "zod";

const generateSchema = z.object({
    weeksAhead: z.number().int().min(1).max(12).optional(),
    clientId: z.number().int().positive().optional(),
    taskId: z.number().int().positive().optional(),
    defaultTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    preview: z.boolean().optional(),
    excludeDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(84).optional(),
}).strict();

const DAY_TO_NUMBER_UPPER: Record<string, number> = {
    SUNDAY: 0, MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6,
    DOMINGO: 0, SEGUNDA: 1, TERCA: 2, QUARTA: 3, QUINTA: 4, SEXTA: 5, SABADO: 6,
    DOM: 0, SEG: 1, TER: 2, QUA: 3, QUI: 4, SEX: 5, SAB: 6
};

function parseDaysToNumbers(input: unknown): number[] {
    const days = new Set<number>();
    if (!input) return [];

    let rawList: unknown[] = [];

    if (Array.isArray(input)) {
        rawList = input;
    } else if (typeof input === 'string') {
        try { rawList = JSON.parse(input); } catch { }
        if (!Array.isArray(rawList)) {
            // Maybe single string "MONDAY"?
            // Check if comma separated
            if (input.includes(',')) {
                rawList = input.split(',').map(s => s.trim());
            } else {
                rawList = [input];
            }
        }
    } else if (typeof input === 'object') {
        // Handle { "MONDAY": true } or { "0": "MONDAY" }
        Object.entries(input).forEach(([k, v]) => {
            // If value is true (boolean), allow key
            if (v === true || v === 'true') {
                rawList.push(k);
            }
            // If key is index (numeric), allow value
            else if (!isNaN(Number(k)) && typeof v === 'string') {
                rawList.push(v);
            }
        });
    }

    rawList.forEach(item => {
        // Handle number directly
        if (typeof item === 'number') {
            if (item >= 0 && item <= 6) days.add(item);
            return;
        }
        // Handle string
        if (typeof item === 'string') {
            // Try number parse "1"
            const n = parseInt(item);
            if (!isNaN(n) && String(n) === item.trim() && n >= 0 && n <= 6) {
                days.add(n);
                return;
            }
            // Try name match
            const upper = item.toUpperCase().trim()
                .normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // Remove accents (Terça -> Terca)

            if (DAY_TO_NUMBER_UPPER[upper] !== undefined) {
                days.add(DAY_TO_NUMBER_UPPER[upper]);
            }
        }
    });

    return Array.from(days);
}

/**
 * POST /api/training-sessions/generate
 * Gera sessões de treino para as próximas X semanas baseado nas ClientTasks
 * 
 * Body:
 * - weeksAhead: número de semanas para gerar (default: 4)
 * - clientId?: opcional, gerar apenas para um cliente específico
 * - taskId?: opcional, gerar apenas para uma tarefa específica
 * - defaultTime?: hora padrão para os treinos (default: "09:00")
 * - preview?: se true, retorna lista sem criar (dry-run)
 * - excludeDates?: array de datas ISO a excluir da geração
 */
export const POST = apiHandler(async (req: Request) => {
    const csrfError = assertSameOrigin(req);
    if (csrfError) return csrfError;

    const { user } = await requireUser(["ADMIN", "PROVIDER"]);
    const ctx = createRequestContext(req);

    const parsed = await parseBody(req, generateSchema, { route: "/api/training-sessions/generate" });
    if (parsed.errorResponse) return parsed.errorResponse;
    const body = parsed.data;
    const weeksAhead = body.weeksAhead ?? 4;
    const clientId = body.clientId;
    const taskId = body.taskId;
    const defaultTime = body.defaultTime ?? "09:00";
    const isPreview = body.preview === true;
    const excludeDates: string[] = body.excludeDates ?? [];

    // Buscar ClientTasks ativas
    const maxTasks = 200;
    const clientTasks = await prisma.clientTask.findMany({
        where: {
            ...(clientId && { clientId }),
            ...(taskId && { id: taskId }),
            // Se não for admin, só pode gerar para seus próprios clientes
            ...(user.role === "PROVIDER" && {
                ownerId: user.id,
            }),
        },
        select: {
            id: true,
            daysOfWeek: true,
            title: true,
            trainingType: true,
            client: {
                select: { name: true },
            },
        },
        take: maxTasks + 1,
    });
    if (clientTasks.length > maxTasks) {
        return badRequest("Foram encontradas muitas tarefas. Informe clientId ou taskId para limitar a geração.");
    }

    // Calcular o período antes da saída para manter o mesmo contrato quando não há tarefas.
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const endDate = new Date(today);
    endDate.setDate(endDate.getDate() + (weeksAhead * 7) - 1);
    endDate.setHours(23, 59, 59, 999);

    const period = {
        start: today.toISOString().slice(0, 10),
        end: endDate.toISOString().slice(0, 10),
    };

    if (clientTasks.length === 0) {
        if (isPreview) {
            return ok({
                preview: true,
                sessions: [],
                count: 0,
                newCount: 0,
                existingCount: 0,
                period,
            }, { requestId: ctx.requestId });
        }

        return ok({
            message: "Nenhuma ClientTask encontrada",
            generated: 0,
            tasksProcessed: 0,
            weeksAhead,
            period,
        }, { requestId: ctx.requestId });
    }

    // Buscar sessões já existentes para evitar duplicatas
    const maxSessions = 5000;
    const existingSessions = await prisma.trainingSession.findMany({
        where: {
            scheduledAt: {
                gte: today,
                lte: endDate,
            },
            clientTaskId: {
                in: clientTasks.map((t: { id: number }) => t.id),
            },
        },
        select: {
            clientTaskId: true,
            scheduledAt: true,
        },
        take: maxSessions + 1,
    });
    if (existingSessions.length > maxSessions) {
        return badRequest("Há sessões demais no período para gerar com segurança. Reduza o período ou selecione uma tarefa.");
    }

    // Criar um Set para rápida verificação de duplicatas
    const existingSet = new Set(
        existingSessions.map((s: { clientTaskId: number; scheduledAt: Date }) =>
            `${s.clientTaskId}-${s.scheduledAt.toISOString().slice(0, 10)}`
        )
    );

    // Gerar sessões
    type SessionPreview = {
        clientTaskId: number;
        scheduledAt: Date;
        status: "SCHEDULED";
        notes: string | null;
        // Dados extras para preview
        taskTitle?: string;
        trainingType?: string;
        clientName?: string;
        dateISO?: string;
        alreadyExists?: boolean; // Flag para indicar se já existe
    };

    const sessionsToCreate: SessionPreview[] = [];
    const allSessionsForPreview: SessionPreview[] = []; // Todas as sessões para preview (novas + existentes)

    const [hours, minutes] = defaultTime.split(":").map(Number);
    const excludeSet = new Set(excludeDates);

    for (const task of clientTasks) {
        const daysOfWeek = parseDaysToNumbers(task.daysOfWeek);

        if (daysOfWeek.length === 0) continue;

        // Iterar por cada dia do período
        const current = new Date(today);
        while (current <= endDate) {
            const dayOfWeek = current.getDay();


            // Verificar se este dia está nos dias atribuídos
            // daysOfWeek agora é number[], e dayOfWeek é number (0-6)
            const isMatch = daysOfWeek.includes(dayOfWeek);

            if (isMatch) {
                const dateKey = `${task.id}-${current.toISOString().slice(0, 10)}`;
                const dateStr = current.toISOString().slice(0, 10);
                const alreadyExists = existingSet.has(dateKey);

                const scheduledAt = new Date(current);
                scheduledAt.setHours(hours, minutes, 0, 0);

                const sessionData: SessionPreview = {
                    clientTaskId: task.id,
                    scheduledAt,
                    status: "SCHEDULED",
                    notes: null,
                    taskTitle: task.title,
                    trainingType: task.trainingType,
                    clientName: task.client?.name,
                    dateISO: dateStr,
                    alreadyExists,
                };

                // Adicionar para preview (todas as sessões)
                if (allSessionsForPreview.length >= maxSessions) {
                    return badRequest("A geração excede o limite de 5.000 sessões. Selecione menos tarefas ou reduza o período.");
                }
                allSessionsForPreview.push(sessionData);

                // Só criar se não existir e não está na lista de exclusão
                if (!alreadyExists && !excludeSet.has(dateStr)) {
                    sessionsToCreate.push(sessionData);
                    // Adicionar ao Set para evitar duplicatas dentro do mesmo loop
                    existingSet.add(dateKey);
                }
            }

            current.setDate(current.getDate() + 1);
        }
    }


    // Se for preview, retornar lista sem criar (inclui todas: novas + existentes)
    if (isPreview) {
        const newCount = allSessionsForPreview.filter(s => !s.alreadyExists).length;
        const existingCount = allSessionsForPreview.filter(s => s.alreadyExists).length;

        return ok({
            preview: true,
            sessions: allSessionsForPreview.map(s => ({
                clientTaskId: s.clientTaskId,
                scheduledAt: s.scheduledAt.toISOString(),
                taskTitle: s.taskTitle,
                trainingType: s.trainingType,
                clientName: s.clientName,
                dateISO: s.dateISO,
                alreadyExists: s.alreadyExists,
            })),
            count: allSessionsForPreview.length,
            newCount,
            existingCount,
            period,
            // DEBUG INFO EXPOSED TO UI
            _debug: {
                tasksFound: clientTasks.length,
                user: { id: user.id, role: user.role },
                inputs: { clientId, taskId, weeksAhead },
                sampleTask: clientTasks[0] ? {
                    id: clientTasks[0].id,
                    daysRaw: clientTasks[0].daysOfWeek,
                    daysParsed: parseDaysToNumbers(clientTasks[0].daysOfWeek)
                } : null
            }
        }, { requestId: ctx.requestId });
    }

    // Inserir em lote em 1 única query (duplicatas já filtradas por existingSet + skipDuplicates como garantia)
    let generatedCount = 0;
    if (sessionsToCreate.length > 0) {
        const result = await prisma.trainingSession.createMany({
            data: sessionsToCreate.map((session) => ({
                clientTaskId: session.clientTaskId,
                scheduledAt: session.scheduledAt,
                status: session.status,
                notes: session.notes,
            })),
            skipDuplicates: true,
        });
        generatedCount = result.count;
    }

    // Audit log
    await recordAuditLog({
        action: "TRAINING_SESSIONS_GENERATE",
        actorId: user.id,
        actorRole: user.role,
        targetType: "TRAINING_SESSION",
        requestId: ctx.requestId,
        ip: ctx.ip,
        userAgent: ctx.userAgent,
        metadata: {
            weeksAhead,
            clientId,
            taskId,
            tasksProcessed: clientTasks.length,
            sessionsGenerated: generatedCount,
        },
    });

    return ok({
        message: `Geradas ${generatedCount} sessões para ${clientTasks.length} tarefas`,
        generated: generatedCount,
        tasksProcessed: clientTasks.length,
        weeksAhead,
        period: {
            start: today.toISOString().slice(0, 10),
            end: endDate.toISOString().slice(0, 10),
        },
    }, { requestId: ctx.requestId });
});

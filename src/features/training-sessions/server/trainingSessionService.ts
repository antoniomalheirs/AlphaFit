// src/features/training-sessions/server/trainingSessionService.ts
// Service layer para Training Sessions (Calendário)

import { prisma } from "@/lib/prisma";
import { SessionStatus } from "@/generated/prisma/client";
import { updateStreak } from "@/lib/streakService";
import { checkAndAwardBadges, BADGE_INFO } from "@/lib/badgeService";
import { awardXP, XP_REWARDS, getLevelProgress } from "@/lib/xpService";

// ==========================================
// TIPOS
// ==========================================

export type SessionListOptions = {
    userId: string;
    userRole: "ADMIN" | "PROVIDER" | "CLIENT";
    startDate: Date;
    endDate: Date;
    clientId?: number;
    statusFilter?: SessionStatus[];
};

export type SessionCreateInput = {
    clientTaskId: number;
    scheduledAt: Date;
    notes?: string | null;
};

export type SessionUpdateInput = {
    status?: SessionStatus;
    scheduledAt?: Date;
    notes?: string | null;
    durationMinutes?: number | null;
};

export type SessionCompleteInput = {
    durationMinutes?: number | null;
    notes?: string | null;
};

export type GamificationResult = {
    streak: {
        current: number;
        longest: number;
        isNew: boolean;
        milestoneReached: number | null;
    };
    totalWorkouts: number;
    newBadges: Array<{ type: string; name: string; description: string; icon: string }>;
    xp: {
        awarded: number;
        total: number;
        level: number;
        leveledUp: boolean;
        previousLevel: number;
        levelTitle: string;
        progress: ReturnType<typeof getLevelProgress>;
    };
};

async function processSessionGamificationReward(sessionId: number): Promise<GamificationResult | null> {
    try {
        return await prisma.$transaction(async (tx) => {
            const reward = await tx.sessionGamificationReward.findUnique({ where: { sessionId } });
            if (!reward || reward.processedAt) return null;

            // Serialize reward calculations for one user, including distinct sessions.
            await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "User" WHERE "id" = ${reward.userId} FOR UPDATE`;
            const streakData = await updateStreak(reward.userId, tx);
            const newBadges = await checkAndAwardBadges(reward.userId, {
                currentStreak: streakData.currentStreak,
                totalWorkouts: streakData.totalWorkouts,
                workoutTime: new Date(),
            }, tx);

            let totalXP = XP_REWARDS.WORKOUT_COMPLETE;
            if (streakData.currentStreak > 1) totalXP += XP_REWARDS.STREAK_DAY * Math.min(streakData.currentStreak, 30);
            if (newBadges.length > 0) totalXP += XP_REWARDS.BADGE_EARNED * newBadges.length;

            const xpResult = await awardXP(reward.userId, totalXP, "workout_complete", tx);
            await tx.sessionGamificationReward.update({
                where: { sessionId },
                data: { processedAt: new Date(), lastError: null },
            });

            return {
                streak: {
                    current: streakData.currentStreak,
                    longest: streakData.longestStreak,
                    isNew: streakData.isNewStreak,
                    milestoneReached: streakData.milestoneReached,
                },
                totalWorkouts: streakData.totalWorkouts,
                newBadges: newBadges.map((type) => ({ type, ...BADGE_INFO[type] })),
                xp: {
                    awarded: xpResult.xpAwarded,
                    total: xpResult.totalXP,
                    level: xpResult.level,
                    leveledUp: xpResult.leveledUp,
                    previousLevel: xpResult.previousLevel,
                    levelTitle: xpResult.levelTitle,
                    progress: getLevelProgress(xpResult.totalXP, xpResult.level),
                },
            };
        }, { isolationLevel: "Serializable" });
    } catch (error) {
        await prisma.sessionGamificationReward.updateMany({
            where: { sessionId, processedAt: null },
            data: { attempts: { increment: 1 }, lastError: "processing_failed" },
        });
        console.error("[Gamification] Reward processing failed", { sessionId, error });
        throw error;
    }
}

export async function processPendingSessionGamificationRewards(limit = 100) {
    const pending = await prisma.sessionGamificationReward.findMany({
        where: { processedAt: null },
        orderBy: { createdAt: "asc" },
        take: Math.min(Math.max(limit, 1), 500),
        select: { sessionId: true },
    });
    let processed = 0;
    let failed = 0;
    for (const reward of pending) {
        try {
            if (await processSessionGamificationReward(reward.sessionId)) processed++;
        } catch {
            failed++;
        }
    }
    return { inspected: pending.length, processed, failed };
}

/**
 * Processes a durable reward created by the legacy daily-task completion API.
 * The reward effects and terminal job state commit together, so retries cannot
 * award XP twice and a transient failure leaves the job available to the runner.
 */
export async function processClientTaskDayGamificationReward(
    jobId: string,
    workerId?: string,
): Promise<{ gamification: GamificationResult | null; pending: boolean }> {
    const processorId = workerId ?? `inline-${globalThis.crypto.randomUUID()}`;

    try {
        return await prisma.$transaction(async (tx) => {
            let job = await tx.backgroundJob.findUnique({ where: { id: jobId } });
            if (!job || job.type !== "client-task.day-reward") return { gamification: null, pending: false };
            if (job.status === "completed") return { gamification: null, pending: false };

            if (workerId) {
                if (job.status !== "running" || job.lockedBy !== workerId) {
                    return { gamification: null, pending: job.status !== "completed" };
                }
            } else {
                const claim = await tx.backgroundJob.updateMany({
                    where: {
                        id: jobId,
                        type: "client-task.day-reward",
                        status: "pending",
                        lockedBy: null,
                        deadLetteredAt: null,
                    },
                    data: { status: "running", lockedBy: processorId, lockedAt: new Date() },
                });
                if (claim.count !== 1) {
                    const current = await tx.backgroundJob.findUnique({
                        where: { id: jobId },
                        select: { status: true },
                    });
                    return { gamification: null, pending: current?.status !== "completed" };
                }
                job = await tx.backgroundJob.findUniqueOrThrow({ where: { id: jobId } });
            }

            const payload = job.payload as {
                userId?: unknown;
                trainingType?: unknown;
            } | null;
            if (typeof payload?.userId !== "string" || typeof payload.trainingType !== "string") {
                throw new Error("Invalid client task reward payload");
            }
            const userId = payload.userId;
            const trainingType = payload.trainingType;

            // Serialize rewards across sessions and task completions for one user.
            const lockedUser = await tx.$queryRaw<Array<{ id: string }>>`
                SELECT "id" FROM "User" WHERE "id" = ${userId} FOR UPDATE
            `;
            if (lockedUser.length === 0) throw new Error("Reward user not found");

            const streakData = await updateStreak(userId, tx);
            const muscleCounterMap: Record<string, string> = {
                COSTAS: "workoutsCostas",
                PEITO: "workoutsPeito",
                PERNAS: "workoutsPernas",
                OMBRO: "workoutsOmbro",
                BRACOS: "workoutsBracos",
                CORE: "workoutsCore",
            };
            const counterField = muscleCounterMap[trainingType];
            if (counterField) {
                await tx.user.update({
                    where: { id: userId },
                    data: { [counterField]: { increment: 1 } },
                });
            }

            const newBadges = await checkAndAwardBadges(userId, {
                currentStreak: streakData.currentStreak,
                totalWorkouts: streakData.totalWorkouts,
                workoutTime: new Date(),
                trainingType,
            }, tx);

            let totalXP = XP_REWARDS.WORKOUT_COMPLETE;
            if (streakData.totalWorkouts === 1) totalXP += XP_REWARDS.FIRST_WORKOUT;
            if (streakData.currentStreak > 1) {
                totalXP += XP_REWARDS.STREAK_DAY * Math.min(streakData.currentStreak, 30);
            }
            if (streakData.milestoneReached) {
                const milestoneXP: Record<number, number> = {
                    7: XP_REWARDS.STREAK_7,
                    14: XP_REWARDS.STREAK_14,
                    30: XP_REWARDS.STREAK_30,
                    100: XP_REWARDS.STREAK_100,
                };
                totalXP += milestoneXP[streakData.milestoneReached] ?? 0;
            }
            totalXP += newBadges.length * XP_REWARDS.BADGE_EARNED;

            const xpResult = await awardXP(userId, totalXP, "workout_complete", tx);
            const jobUpdate = await tx.backgroundJob.updateMany({
                where: {
                    id: jobId,
                    type: "client-task.day-reward",
                    status: "running",
                    lockedBy: processorId,
                    attempts: job.attempts,
                    deadLetteredAt: null,
                },
                data: { status: "completed", lockedBy: null, lockedAt: null, lastError: null },
            });
            if (jobUpdate.count !== 1) throw new Error("Reward job lease was lost");

            return {
                pending: false,
                gamification: {
                    streak: {
                        current: streakData.currentStreak,
                        longest: streakData.longestStreak,
                        isNew: streakData.isNewStreak,
                        milestoneReached: streakData.milestoneReached,
                    },
                    totalWorkouts: streakData.totalWorkouts,
                    newBadges: newBadges.map((type) => ({ type, ...BADGE_INFO[type] })),
                    xp: {
                        awarded: xpResult.xpAwarded,
                        total: xpResult.totalXP,
                        level: xpResult.level,
                        leveledUp: xpResult.leveledUp,
                        previousLevel: xpResult.previousLevel,
                        levelTitle: xpResult.levelTitle,
                        progress: getLevelProgress(xpResult.totalXP, xpResult.level),
                    },
                },
            };
        }, { isolationLevel: "Serializable" });
    } catch (error) {
        console.error("[Gamification] Task-day reward processing failed", { jobId, error });
        if (workerId) throw error;
        return { gamification: null, pending: true };
    }
}

// ==========================================
// LISTAGEM
// ==========================================

/**
 * Lista sessões de treino em um período, respeitando permissões do usuário
 */
export async function listSessionsForPeriod(options: SessionListOptions) {
    const { userId, userRole, startDate, endDate, clientId, statusFilter } = options;

    // A rota passa o limite inclusivo em UTC após validar o dia ISO.
    const maxResults = 5001;

    // Construir where clause baseado no role
    let taskWhere: Record<string, unknown> = {};

    if (userRole === "PROVIDER") {
        taskWhere = { ownerId: userId };
        if (clientId) {
            taskWhere.clientId = clientId;
        }
    } else if (userRole === "CLIENT") {
        // Filtra pelo vínculo de login direto na consulta de sessões.
        taskWhere = { client: { authUserId: userId } };
    } else if (userRole === "ADMIN") {
        if (clientId) {
            taskWhere.clientId = clientId;
        }
    }

    // Buscar sessões com os filtros
    const sessions = await prisma.trainingSession.findMany({
        where: {
            scheduledAt: {
                gte: startDate,
                lte: endDate,
            },
            ...(statusFilter && statusFilter.length > 0 && {
                status: { in: statusFilter },
            }),
            clientTask: taskWhere,
        },
        include: {
            clientTask: {
                select: {
                    id: true,
                    title: true,
                    description: true,
                    trainingType: true,
                    clientId: true,
                    client: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                },
            },
        },
        orderBy: [{ scheduledAt: "asc" }, { id: "asc" }],
        take: maxResults,
    });

    return sessions;
}

// ==========================================
// LEITURA INDIVIDUAL
// ==========================================

/**
 * Busca uma sessão pelo ID, verificando permissões
 */
export async function getSessionById(sessionId: number, userId: string, userRole: string) {
    const session = await prisma.trainingSession.findUnique({
        where: { id: sessionId },
        include: {
            clientTask: {
                include: {
                    client: { select: { id: true, name: true, authUserId: true } },
                    exercises: true,
                },
            },
        },
    });

    if (!session) {
        return null;
    }

    // Verificar acesso
    if (userRole === "PROVIDER" && session.clientTask.ownerId !== userId) {
        return null;
    }
    if (userRole === "CLIENT" && session.clientTask.client.authUserId !== userId) {
        return null;
    }

    return session;
}

// ==========================================
// CRIAÇÃO
// ==========================================

/**
 * Cria uma nova sessão de treino
 */
export async function createSession(
    input: SessionCreateInput,
    userId: string,
    userRole: "ADMIN" | "PROVIDER"
) {
    // Verificar se a tarefa existe e pertence ao usuário
    const task = await prisma.clientTask.findFirst({
        where: userRole === "ADMIN"
            ? { id: input.clientTaskId }
            : { id: input.clientTaskId, ownerId: userId },
        select: { id: true, title: true },
    });

    if (!task) {
        throw new Error("Tarefa não encontrada");
    }

    // Criar a sessão
    const session = await prisma.trainingSession.create({
        data: {
            clientTaskId: input.clientTaskId,
            scheduledAt: input.scheduledAt,
            notes: input.notes || null,
            status: "SCHEDULED",
        },
        include: {
            clientTask: {
                select: {
                    id: true,
                    title: true,
                    trainingType: true,
                },
            },
        },
    });

    return session;
}

// ==========================================
// ATUALIZAÇÃO
// ==========================================

/**
 * Atualiza uma sessão de treino
 */
export async function updateSession(
    sessionId: number,
    input: SessionUpdateInput,
    userId: string,
    userRole: string
) {
    // Buscar sessão existente
    const existingSession = await prisma.trainingSession.findUnique({
        where: { id: sessionId },
        select: {
            clientTask: {
                select: {
                    ownerId: true,
                    client: { select: { authUserId: true } },
                },
            },
        },
    });

    if (!existingSession) {
        throw new Error("Sessão não encontrada");
    }

    // Verificar acesso
    if (userRole === "PROVIDER" && existingSession.clientTask.ownerId !== userId) {
        throw new Error("Sessão não encontrada");
    }
    if (userRole === "CLIENT" && existingSession.clientTask.client.authUserId !== userId) {
        throw new Error("Sessão não encontrada");
    }

    const updatedSession = await prisma.trainingSession.update({
        where: { id: sessionId },
        data: input,
        include: {
            clientTask: {
                select: {
                    id: true,
                    title: true,
                    trainingType: true,
                },
            },
        },
    });

    return updatedSession;
}

// ==========================================
// CONCLUSÃO (com Gamification)
// ==========================================

/**
 * Marca uma sessão como concluída e processa gamification
 */
export async function completeSession(
    sessionId: number,
    input: SessionCompleteInput,
    userId: string,
    userRole: string
): Promise<{ session: Awaited<ReturnType<typeof prisma.trainingSession.update>>; gamification: GamificationResult | null }> {
    // Buscar sessão existente
    const existingSession = await prisma.trainingSession.findUnique({
        where: { id: sessionId },
        select: {
            status: true,
            notes: true,
            clientTask: {
                select: {
                    ownerId: true,
                    client: { select: { authUserId: true } },
                },
            },
        },
    });

    if (!existingSession) {
        throw new Error("Sessão não encontrada");
    }

    // Verificar acesso
    if (userRole === "PROVIDER" && existingSession.clientTask.ownerId !== userId) {
        throw new Error("Sessão não encontrada");
    }
    if (userRole === "CLIENT" && existingSession.clientTask.client.authUserId !== userId) {
        throw new Error("Sessão não encontrada");
    }

    // Only the first transition to COMPLETED may issue workout rewards.
    const transition = await prisma.$transaction(async (tx) => {
        const result = await tx.trainingSession.updateMany({
            where: {
                id: sessionId,
                status: { in: ["SCHEDULED", "RESCHEDULED", "SKIPPED"] },
                ...(userRole === "PROVIDER"
                    ? { clientTask: { ownerId: userId } }
                    : userRole === "CLIENT"
                        ? { clientTask: { client: { authUserId: userId } } }
                        : {}),
            },
            data: {
                status: "COMPLETED",
                completedAt: new Date(),
                durationMinutes: input.durationMinutes || null,
                notes: input.notes || existingSession.notes,
            },
        });
        if (result.count === 1 && userRole === "CLIENT") {
            await tx.sessionGamificationReward.create({ data: { sessionId, userId } });
        }
        return result;
    }, { isolationLevel: "Serializable" });

    const sessionInclude = {
        include: {
            clientTask: {
                select: {
                    id: true,
                    title: true,
                    trainingType: true,
                },
            },
        },
    } as const;

    if (transition.count === 0) {
        const currentSession = await prisma.trainingSession.findUnique({
            where: { id: sessionId },
            ...sessionInclude,
        });
        if (currentSession?.status === "COMPLETED") {
            const reward = userRole === "CLIENT"
                ? await prisma.sessionGamificationReward.findUnique({ where: { sessionId }, select: { userId: true, processedAt: true } })
                : null;
            const gamification = reward?.userId === userId && !reward.processedAt
                ? await processSessionGamificationReward(sessionId)
                : null;
            return { session: currentSession, gamification };
        }
        throw new Error("Sessão não pode ser concluída neste estado");
    }

    const updatedSession = await prisma.trainingSession.findUniqueOrThrow({
        where: { id: sessionId },
        ...sessionInclude,
    });

    const gamificationResult = userRole === "CLIENT"
        ? await processSessionGamificationReward(sessionId)
        : null;

    return { session: updatedSession, gamification: gamificationResult };
}

// ==========================================
// EXCLUSÃO
// ==========================================

/**
 * Exclui uma sessão de treino
 */
export async function deleteSession(
    sessionId: number,
    userId: string,
    userRole: "ADMIN" | "PROVIDER"
) {
    // Buscar sessão existente
    const existingSession = await prisma.trainingSession.findUnique({
        where: { id: sessionId },
        select: {
            clientTask: { select: { ownerId: true } },
        },
    });

    if (!existingSession) {
        throw new Error("Sessão não encontrada");
    }

    // Verificar acesso
    if (userRole === "PROVIDER" && existingSession.clientTask.ownerId !== userId) {
        throw new Error("Sessão não encontrada");
    }

    await prisma.trainingSession.delete({ where: { id: sessionId } });

    return { deleted: true };
}

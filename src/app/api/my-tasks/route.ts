// src/app/api/my-tasks/route.ts
import { apiHandler } from "@/lib/api-handler";
import { requireUser } from "@/lib/authz";
import { ok } from "@/lib/httpResponses";
import { prisma } from "@/lib/prisma";
import { normalizeTrainingType } from "@/lib/trainingTypes";
import { parseDailyDone, parseDaysOfWeek } from "@/lib/schemas";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/my-tasks
 * Returns tasks assigned to the currently logged-in CLIENT user.
 * This enforces access rules: CLIENTs can only see their own tasks.
 */
async function GET_impl() {
    const { user } = await requireUser(["CLIENT"]);

    // Find the client record for this auth user
    const client = await prisma.client.findFirst({
        where: { authUserId: user.id },
        include: {
            tasks: {
                orderBy: { createdAt: "asc" },
                include: {
                    exercises: true,
                    feedbackThreads: {
                        include: {
                            trainer: { select: { id: true, name: true } },
                            messages: {
                                orderBy: { createdAt: "desc" },
                                take: 1,
                            },
                        },
                    },
                },
            },
        },
    });

    if (!client) {
        return ok([]);
    }

    // Format tasks for the client
    const tasks = client.tasks.map((task) => {
        const threads = task.feedbackThreads ?? [];
        const threadForOwner =
            threads.find((th) => String(th.trainerId) === String(client.ownerId)) ??
            threads[0];

        let feedbackSummary = null;
        if (threadForOwner && threadForOwner.messages?.length) {
            const last = threadForOwner.messages[0];
            feedbackSummary = {
                threadId: threadForOwner.id,
                lastMessageContent: String(last.content),
                lastMessageIsFromClient: !!last.isFromClient,
                lastMessageAt: new Date(last.createdAt).toISOString(),
                trainerName: threadForOwner.trainer?.name ?? null,
            };
        }

        return {
            id: task.id,
            title: task.title,
            description: task.description,
            done: task.done,
            createdAt: task.createdAt.toISOString(),
            clientId: task.clientId,
            ownerId: task.ownerId,
            daysOfWeek: parseDaysOfWeek(task.daysOfWeek),
            trainingType: normalizeTrainingType(task.trainingType),
            dailyDone: parseDailyDone(task.dailyDone),
            feedbackSummary,
            exercises: task.exercises.map(ex => ({
                id: ex.id,
                customName: ex.customName,
                sets: ex.sets,
                repsMin: ex.repsMin,
                repsMax: ex.repsMax,
                restSeconds: ex.restSeconds,
                order: ex.order,
            })),
            exercisesCount: task.exercises.length,
        };
    });

    return ok(tasks);
}

export const GET = apiHandler(GET_impl);

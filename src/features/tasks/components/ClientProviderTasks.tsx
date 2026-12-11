// src/components/ClientProviderTasks.tsx
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import ClientProviderTasksClient from "./ClientProviderTasksClient";
import { normalizeTrainingType } from "@/lib/trainingTypes";
import { parseDailyDone, parseDaysOfWeek } from "@/lib/schemas";


/**
 * Bloco mostrado na home ("/app") para usuários com role=CLIENT.
 * Busca as tarefas atribuídas pelo prestador e delega a renderização
 * e interações (filtros, marcar concluída) para o componente client-side.
 */
export default async function ClientProviderTasks() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return null;
  }

  const user = session.user as {
    id?: string;
    role?: "PROVIDER" | "CLIENT" | "ADMIN";
    [key: string]: unknown;
  };

  if (!user.id || user.role !== "CLIENT") {
    return null;
  }

  const client = await prisma.client.findFirst({
    where: { authUserId: user.id },
    select: {
      id: true,
      ownerId: true,
      tasks: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          title: true,
          description: true,
          done: true,
          daysOfWeek: true,
          trainingType: true,
          dailyDone: true,
          feedbackThreads: {
            select: {
              id: true,
              trainerId: true,
              trainer: { select: { name: true } },
              messages: {
                orderBy: { createdAt: "desc" },
                take: 1, // só a última mensagem
                select: {
                  content: true,
                  isFromClient: true,
                  createdAt: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!client) {
    return null;
  }

const tasks =
  client.tasks.map((task) => {
    type FeedbackThreadLite = {
      id: number;
      trainerId: string | number;
      trainer?: { id: string | number; name: string | null } | null;
      messages?: {
        content: string;
        isFromClient?: boolean | null;
        createdAt: Date | string;
      }[];
    };

    const threads = (task.feedbackThreads ?? []) as FeedbackThreadLite[];

    const threadForOwner =
      threads.find(
        (th) => String(th.trainerId) === String(client.ownerId)
      ) ?? threads[0];

    let feedbackSummary: null | {
      threadId: number;
      lastMessageContent: string;
      lastMessageIsFromClient: boolean;
      lastMessageAt: string;
      trainerName: string | null;
    } = null;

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
      daysOfWeek: parseDaysOfWeek(task.daysOfWeek),
      trainingType: normalizeTrainingType(task.trainingType),
      dailyDone: parseDailyDone(task.dailyDone),
      feedbackSummary,
    };
  }) ?? [];



  return (
    <ClientProviderTasksClient
      initialTasks={tasks}
      clientId={client.id}
    />
  );
}

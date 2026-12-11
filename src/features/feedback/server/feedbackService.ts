// src/features/feedback/server/feedbackService.ts
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/features/auth/roles";
import { notifyNewFeedbackMessage } from "@/lib/pushNotifications";

export type UserRole = Role | null;

export async function upsertFeedbackThread(options: {
  clientId: number;
  clientTaskId: number;
  trainerId: string;
  db?: Prisma.TransactionClient;
}) {
  const { clientId, clientTaskId, trainerId } = options;
  const db = options.db ?? prisma;

  // 1. Tenta encontrar a thread existente manualmente primeiro
  // Isso contorna o problema de UNIQUE constraint com NULL no SQLite/Prisma
  // que permite duplicatas se um dos campos for NULL.
  const existing = await db.feedbackThread.findFirst({
    where: {
      clientId,
      trainerId,
      // Se clientTaskId for 0 ou falsy, buscamos onde é null. Se tiver valor, busca o valor.
      clientTaskId: clientTaskId || null,
    },
  });

  if (existing) {
    // Se achou, retorna ela com os includes necessários
    return db.feedbackThread.findUniqueOrThrow({
      where: { id: existing.id },
      include: {
        client: { select: { id: true, name: true } },
        clientTask: { select: { id: true, title: true } },
        messages: {
          orderBy: { createdAt: "asc" },
          take: 0,
          include: {
            author: { select: { id: true, name: true, role: true } },
          },
        },
      },
    });
  }

  // 2. Se não achou, cria uma nova
  // Aqui usamos create, não upsert, pois já validamos a existência.
  return db.feedbackThread.create({
    data: {
      clientId,
      trainerId,
      clientTaskId: clientTaskId || null,
    },
    include: {
      client: { select: { id: true, name: true } },
      clientTask: { select: { id: true, title: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        take: 0,
        include: {
          author: { select: { id: true, name: true, role: true } },
        },
      },
    },
  });
}

export async function getFeedbackThreadWithMessages(
  threadId: number,
  options: { beforeMessageId?: number; limit?: number } = {},
) {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 100);
  const thread = await prisma.feedbackThread.findUnique({
    where: { id: threadId },
    include: {
      client: {
        select: {
          id: true,
          name: true,
          authUserId: true,
        },
      },
      clientTask: { select: { id: true, title: true } },
      messages: {
        where: options.beforeMessageId ? { id: { lt: options.beforeMessageId } } : undefined,
        orderBy: { id: "desc" },
        take: limit + 1,
        include: {
          author: { select: { id: true, name: true, role: true } },
        },
      },
    },
  });

  if (!thread) return null;
  const messagesHasMore = thread.messages.length > limit;
  const messages = thread.messages.slice(0, limit).reverse();
  return {
    ...thread,
    messages,
    messagesHasMore,
    messagesCursor: messages[0]?.id ?? null,
  };
}

export async function listFeedbackThreadsForUser(options: {
  userId: string;
  role: UserRole;
  limit?: number;
  skip?: number;
}) {
  const { userId, role, limit = 50, skip = 0 } = options;

  let where: NonNullable<Parameters<typeof prisma.feedbackThread.findMany>[0]>["where"] = {};

  if (role === "CLIENT") {
    where = {
      client: {
        authUserId: userId,
      },
    };
  } else if (role === "PROVIDER") {
    where = {
      trainerId: userId,
    };
  } else if (role === "ADMIN") {
    where = {};
  } else {
    where = { id: -1 };
  }

  const threads = await prisma.feedbackThread.findMany({
    where,
    take: limit,
    skip,
    include: {
      client: {
        select: {
          id: true,
          name: true,
          authUser: { select: { image: true } }
        }
      },
      clientTask: { select: { id: true, title: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          author: { select: { id: true, name: true, role: true } },
        },
      },
    },
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
  });

  return threads;
}

export async function createFeedbackMessage(options: {
  threadId: number;
  authorId: string;
  content: string;
  isFromClient: boolean;
}) {
  const { threadId, authorId, content, isFromClient } = options;

  const [message, , thread] = await Promise.all([
    prisma.feedbackMessage.create({
      data: {
        threadId,
        authorId,
        content,
        isFromClient,
      },
      include: {
        author: { select: { id: true, name: true, role: true } },
      },
    }),
    // Atualiza timestamp da thread
    prisma.feedbackThread.update({
      where: { id: threadId },
      data: { updatedAt: new Date() },
    }),
    // Busca a thread para saber quem notificar
    prisma.feedbackThread.findUnique({
      where: { id: threadId },
      select: {
        id: true,
        trainerId: true,
        client: { select: { authUserId: true } },
      },
    }),
  ]);

  if (thread) {
    // Se mensagem é do cliente, notifica o treinador
    // Se mensagem é do treinador, notifica o cliente
    const recipientUserId = isFromClient
      ? thread.trainerId
      : thread.client?.authUserId;

    if (recipientUserId) {
      // Envia em background (não bloqueia a resposta)
      notifyNewFeedbackMessage(
        recipientUserId,
        message.author.name || "Alguém",
        content,
        threadId
      ).catch((err) => console.error("[Push] Erro ao notificar feedback:", err));
    }
  }

  return message;
}

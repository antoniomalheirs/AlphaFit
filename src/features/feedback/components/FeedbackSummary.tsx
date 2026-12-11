// src/features/feedback/components/FeedbackSummary.tsx
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";
import type { Role } from "@/features/auth/roles";
import Link from "next/link";
import { MessageSquare, Clock, ArrowUpRight, AlertCircle } from "lucide-react";

type FeedbackSummaryProps = {
  userId: string;
  role: Role;
};

export default async function FeedbackSummary({ userId, role }: FeedbackSummaryProps) {
  // Para CLIENT usamos authUserId, para PROVIDER trainerId, para ADMIN todos
  let where: Prisma.FeedbackThreadWhereInput = {};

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

  const [totalThreads, threadsForAwaiting, lastUpdatedThread] =
    await Promise.all([
      prisma.feedbackThread.count({ where }),

      prisma.feedbackThread.findMany({
        where,
        include: {
          messages: {
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      }),

      prisma.feedbackThread.findFirst({
        where,
        orderBy: { updatedAt: "desc" },
        include: {
          client: { select: { name: true } },
          clientTask: { select: { title: true } },
        },
      }),
    ]);

  const threadsWithClientLastMessage = threadsForAwaiting.filter((thread) => {
    const last = thread.messages[0];
    return last?.isFromClient === true;
  }).length;

  const hasThreads = totalThreads > 0;

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
            <MessageSquare className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Feedbacks ativos
            </p>
            <p className="text-xs text-muted-foreground">
              Conversas de ajuste de treino
            </p>
          </div>
        </div>

        <Link
          href="/feedback"
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-muted/50 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
        >
          Ver todos
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 divide-x divide-border-subtle/60 px-4 py-4">
        <div className="px-2 text-center">
          <p className="text-2xl font-bold text-foreground">{totalThreads}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Conversas</p>
        </div>

        <div className="px-2 text-center">
          <p className="text-2xl font-bold text-amber-500">{threadsWithClientLastMessage}</p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Aguardando</p>
        </div>

        <div className="px-2 text-center">
          <p className="text-sm font-medium text-foreground truncate">
            {lastUpdatedThread
              ? lastUpdatedThread.clientTask?.title ?? "Treino"
              : "—"}
          </p>
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Última atividade</p>
        </div>
      </div>

      {/* Alert */}
      {threadsWithClientLastMessage > 0 && (
        <div className="border-t border-border-subtle/60 px-5 py-3">
          <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            <span className="font-medium text-amber-700">
              {threadsWithClientLastMessage === 1
                ? "1 conversa aguarda sua resposta"
                : `${threadsWithClientLastMessage} conversas aguardam sua resposta`}
            </span>
          </div>
        </div>
      )}

      {/* Last feedback info */}
      {hasThreads && lastUpdatedThread && (
        <div className="border-t border-border-subtle/60 px-5 py-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>
              Último feedback com{" "}
              <span className="font-semibold text-foreground">
                {lastUpdatedThread.client?.name ?? "Aluno"}
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

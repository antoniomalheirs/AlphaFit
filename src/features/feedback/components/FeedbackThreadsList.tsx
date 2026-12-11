// src/features/feedback/components/FeedbackThreadsList.tsx
"use client";

import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { SkeletonCardGrid, EmptyState, ErrorState } from "@/components/states/AsyncStates";
import { useFeedbackThreads } from "@/features/feedback/useFeedbackThreads";
import type { FeedbackThread } from "@/features/feedback/api";
import { formatDate } from "@/lib/formatters";
import { MessageSquare, RefreshCw, AlertCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

type FeedbackThreadsListProps = {
  activeThreadId?: number | null;
};

export default function FeedbackThreadsList({
  activeThreadId,
}: FeedbackThreadsListProps) {
  const router = useRouter();
  const { threads, hasData, loading, error, refresh } = useFeedbackThreads();

  if (loading) {
    return <SkeletonCardGrid cards={4} />;
  }

  if (error && !hasData) {
    return (
      <ErrorState
        title="Erro ao carregar conversas"
        description="Não foi possível carregar as conversas de feedback."
        onRetry={() => void refresh()}
      />
    );
  }

  if (!threads.length) {
    return (
      <EmptyState
        title="Nenhum feedback ativo"
        description="Assim que você iniciar conversas de feedback com seus alunos, elas vão aparecer aqui."
        icon={<MessageSquare className="h-7 w-7 text-primary" />}
      />
    );
  }

  function handleOpen(thread: FeedbackThread) {
    if (!thread.clientId || !thread.clientTaskId) return;
    const search = new URLSearchParams({
      clientId: String(thread.clientId),
      taskId: String(thread.clientTaskId),
    });
    router.push(`/feedback?${search.toString()}`);
  }

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-border-subtle/60 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
            <MessageSquare className="h-4 w-4 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Conversas de feedback
            </p>
            <p className="text-xs text-muted-foreground">
              {threads.length} {threads.length === 1 ? "conversa" : "conversas"}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-muted/50 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Atualizar
        </button>
      </div>

      {/* Threads list */}
      <div className="max-h-[500px] space-y-2 overflow-y-auto p-3 lg:p-4">
        {threads.map((thread) => {
          const last = thread.messages[0];
          const isActive = activeThreadId != null && thread.id === activeThreadId;
          const hasClientMessage = last?.isFromClient;

          return (
            <motion.button
              key={thread.id}
              type="button"
              onClick={() => handleOpen(thread)}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              className={cn(
                "flex w-full items-start justify-between gap-3 rounded-xl border p-3 text-left transition-all duration-200 lg:gap-4 lg:p-4",
                isActive
                  ? "border-primary/50 bg-primary/5 shadow-sm"
                  : "border-border-subtle bg-surface hover:border-primary/30 hover:shadow-sm"
              )}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="truncate text-sm font-medium text-foreground">
                  {thread.clientTask?.title ?? "Treino sem título"}
                </p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium">{thread.client?.name ?? "Aluno"}</span>
                </p>
                <p className="truncate text-xs text-muted-foreground/80">
                  {last?.content
                    ? last.content.length > 60
                      ? `${last.content.slice(0, 60)}…`
                      : last.content
                    : "Sem mensagens ainda"}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {formatDate(last?.createdAt)}
                </span>
                {hasClientMessage && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-600">
                    <AlertCircle className="h-3 w-3" />
                    Responder
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

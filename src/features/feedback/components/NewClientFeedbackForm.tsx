// src/features/feedback/components/NewClientFeedbackForm.tsx
"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Dumbbell, MessageSquare } from "lucide-react";
import { useMyTasks } from "@/features/tasks/useMyTasks";
import { useFeedbackContext } from "./FeedbackTabsController";
import { findOrCreateThread } from "@/features/feedback/api";
import { useToast } from "@/components/ui/toast";
import { EmptyState, ErrorState, SkeletonCardGrid } from "@/components/states/AsyncStates";
import { useOnlineStatus } from "@/hooks/useOffline";

/**
 * Formulário para CLIENTs criarem feedback vinculado a suas tarefas.
 * Mostra lista de tarefas do cliente e permite iniciar chat com o treinador.
 */
export default function NewClientFeedbackForm() {
    const { setSelectedThread, triggerRefresh } = useFeedbackContext();
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();
    const { tasks, hasData, loading, error, refresh } = useMyTasks();
    const [creating, setCreating] = useState<number | null>(null);

    const handleTaskSelect = async (task: {
        id: number;
        clientId: number;
        ownerId?: string;
        title?: string;
    }) => {
        if (!task.ownerId) {
            showToast({ variant: "error", description: "Treinador não encontrado para esta tarefa." });
            return;
        }

        setCreating(task.id);
        try {
            const thread = await findOrCreateThread({
                clientId: task.clientId,
                trainerId: task.ownerId,
                clientTaskId: task.id,
            });

            showToast({ variant: "success", description: "Conversa iniciada com seu treinador!" });
            setSelectedThread(thread);
            triggerRefresh();
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao iniciar conversa." });
        } finally {
            setCreating(null);
        }
    };

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold text-foreground">
                    Escolha um treino
                </h3>
            </div>

            {!isOnline && (
                <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
                    Você pode consultar seus treinos, mas precisa estar online para iniciar uma conversa.
                </p>
            )}

            {loading ? (
                <SkeletonCardGrid cards={3} />
            ) : error && !hasData ? (
                <ErrorState
                    title="Não foi possível carregar treinos"
                    description="Os treinos não estão disponíveis no momento."
                    onRetry={() => void refresh()}
                />
            ) : tasks.length === 0 ? (
                <EmptyState
                    title="Nenhum treino encontrado"
                    description="Você ainda não possui treinos atribuídos."
                />
            ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                    {tasks.map((task) => {
                        const isCreating = creating === task.id;
                        const hasFeedback = Boolean(
                            "feedbackSummary" in task &&
                            (task as { feedbackSummary?: unknown }).feedbackSummary
                        );

                        return (
                            <motion.button
                                key={task.id}
                                type="button"
                                onClick={() =>
                                    handleTaskSelect(
                                        task as { id: number; clientId: number; ownerId?: string; title?: string }
                                    )
                                }
                                disabled={isCreating || !isOnline}
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                aria-label={isOnline
                                    ? `${hasFeedback ? "Abrir conversa existente" : "Iniciar conversa"} sobre ${task.title}`
                                    : `Conversa indisponível offline: ${task.title}`}
                                className={`
                                    group relative flex min-h-16 items-center gap-4 rounded-xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
                                    ${hasFeedback
                                        ? "border-primary/40 bg-primary/5"
                                        : "border-border-subtle bg-surface hover:border-primary/40 hover:shadow-md"
                                    }
                                    disabled:opacity-50
                                `}
                            >
                                {/* Icon */}
                                <div className="h-12 w-12 shrink-0 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                                    <Dumbbell className="h-6 w-6 text-emerald-500" />
                                </div>

                                {/* Content */}
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold text-foreground truncate">
                                        {task.title}
                                    </p>
                                    {task.description && (
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            {task.description}
                                        </p>
                                    )}
                                    {hasFeedback && (
                                        <p className="text-xs text-primary mt-1 flex items-center gap-1">
                                            <MessageSquare className="h-3 w-3" />
                                            Conversa em andamento
                                        </p>
                                    )}
                                </div>

                                {/* Action indicator */}
                                    <div aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary opacity-70 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                                    <MessageSquare className="h-5 w-5" />
                                </div>
                            </motion.button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

// src/features/feedback/components/FeedbackInbox.tsx
"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { motion } from "framer-motion";
import {
    AlertCircle,
    Search,
    MessageSquare,
    Clock,
    Dumbbell,
} from "lucide-react";
import { useFeedbackThreads } from "@/features/feedback/useFeedbackThreads";
import { useFeedbackContext } from "./FeedbackTabsController";
import { formatDate } from "@/lib/formatters";
import { Input } from "@/components/ui/input";
import { EmptyState, SkeletonCardGrid, ErrorState } from "@/components/states/AsyncStates";
import { ClientAvatar } from "@/components/ui/ClientAvatar";

export default function FeedbackInbox() {
    const { setSelectedThread, setActiveTab, refreshKey, userRole } = useFeedbackContext();
    const { threads, hasData, loading, error, refresh, isOffline, isStale } = useFeedbackThreads();
    const [search, setSearch] = useState("");
    const [filter, setFilter] = useState<"all" | "pending" | "replied">("all");

    // Refresh when triggerRefresh is called
    useEffect(() => {
        if (refreshKey > 0) {
            void refresh();
        }
    }, [refreshKey, refresh]);

    const needsReply = useCallback((isFromClient: boolean | undefined) => {
        if (isFromClient === undefined) return false;
        if (userRole === "CLIENT") return !isFromClient;
        return isFromClient;
    }, [userRole]);

    const searchMatchedThreads = useMemo(() => {
        const query = search.trim().toLowerCase();
        if (!query) return threads;

        return threads.filter((thread) =>
            thread.client?.name?.toLowerCase().includes(query) ||
            thread.clientTask?.title?.toLowerCase().includes(query)
        );
    }, [threads, search]);

    const filteredThreads = useMemo(() => {
        return searchMatchedThreads.filter((thread) => {
            const lastMessage = thread.messages?.[0];
            const isPending = needsReply(lastMessage?.isFromClient);

            return filter === "all" ||
                (filter === "pending" && isPending) ||
                (filter === "replied" && !isPending);
        });
    }, [searchMatchedThreads, filter, needsReply]);

    const stats = useMemo(() => {
        const pending = searchMatchedThreads.filter((t) => needsReply(t.messages?.[0]?.isFromClient)).length;
        return {
            total: searchMatchedThreads.length,
            pending,
            replied: searchMatchedThreads.length - pending,
        };
    }, [searchMatchedThreads, needsReply]);

    const handleSelectThread = (thread: typeof threads[0]) => {
        setSelectedThread(thread);
        setActiveTab("chat");
    };

    if (loading) {
        return <SkeletonCardGrid cards={4} />;
    }

    if (error && !hasData) {
        return (
            <ErrorState
                title="Erro ao carregar"
                description="Não foi possível carregar as conversas."
                onRetry={() => void refresh()}
            />
        );
    }

    if (!threads.length) {
        return (
            <EmptyState
                title="Nenhuma conversa"
                description={userRole === "CLIENT"
                    ? "As conversas com seu treinador aparecerão aqui."
                    : "Inicie um feedback com um aluno para acompanhar o treino."}
                icon={<MessageSquare className="h-8 w-8 text-primary" />}
                className="py-12 sm:py-16"
            />
        );
    }

    return (
        <div className="compact-stack">
            {/* Search and Filters */}
            <div className="flex flex-col sm:flex-row gap-3">
                {/* Search */}
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        aria-label="Buscar conversas por aluno ou treino"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Nome do aluno ou treino"
                        className="pl-10 h-11 text-base md:text-sm"
                    />
                </div>

                {/* Filters - Horizontal scroll on mobile */}
                <div role="group" aria-label="Filtrar conversas por status" className="flex items-center gap-2 overflow-x-auto pb-1 -mb-1 scrollbar-none">
                    {[
                        { key: "all", label: "Todas", count: stats.total },
                        { key: "pending", label: "Pendentes", count: stats.pending },
                        { key: "replied", label: "Respondidas", count: stats.replied },
                    ].map((option) => (
                        <button
                            key={option.key}
                            type="button"
                            onClick={() => setFilter(option.key as typeof filter)}
                            aria-pressed={filter === option.key}
                            className={`min-h-11 shrink-0 rounded-lg sm:rounded-xl px-3 sm:px-4 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${filter === option.key
                                ? "bg-primary text-primary-foreground"
                                : "bg-surface border border-border-subtle text-foreground active:bg-surface-muted"
                                }`}
                        >
                            {option.label} <span className="ml-1 opacity-75">({option.count})</span>
                        </button>
                    ))}

                    {/* Sync status */}
                    <span role="status" aria-live="polite" className="hidden sm:inline-flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 text-xs font-medium text-muted-foreground ml-auto shrink-0">
                        <span className="relative flex h-2 w-2">
                            {!isOffline && !isStale && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />}
                            <span className={`relative inline-flex h-2 w-2 rounded-full ${isOffline ? "bg-amber-500" : isStale ? "bg-sky-500" : "bg-emerald-500"}`} />
                        </span>
                        {isOffline ? "Offline: dados sincronizados" : isStale ? "Atualizando dados" : "Atualização automática"}
                    </span>
                </div>
            </div>

            {search.trim() && filteredThreads.length > 0 && (
                <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
                    {filteredThreads.length} {filteredThreads.length === 1 ? "conversa encontrada" : "conversas encontradas"}
                </p>
            )}

            {/* Thread List */}
            <div className="space-y-2 sm:space-y-3">
                {filteredThreads.length === 0 ? (
                    <div role="status" className="rounded-xl border border-border-subtle bg-surface-muted/30 p-4 text-center lg:rounded-2xl lg:p-8">
                        <p className="text-sm text-muted-foreground">
                            {search.trim()
                                ? `Nenhuma conversa corresponde a “${search.trim()}”.`
                                : filter === "pending"
                                    ? "Não há conversas pendentes de resposta."
                                    : "Não há conversas respondidas neste momento."}
                        </p>
                        <button
                            type="button"
                            onClick={() => { setSearch(""); setFilter("all"); }}
                            className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-border-subtle px-4 py-2 text-sm font-medium text-foreground hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            {search.trim() ? "Limpar busca e filtros" : "Ver todas as conversas"}
                        </button>
                    </div>
                ) : (
                    filteredThreads.map((thread, index) => {
                        const lastMessage = thread.messages?.[0];
                        const isPending = needsReply(lastMessage?.isFromClient);

                        return (
                            <motion.button
                                key={thread.id}
                                type="button"
                                onClick={() => handleSelectThread(thread)}
                                aria-label={`${userRole === "CLIENT" ? thread.clientTask?.title ?? "Treino" : thread.client?.name ?? "Aluno"}. ${userRole === "CLIENT" ? "Conversa sobre " : "Treino: "}${thread.clientTask?.title ?? "sem título"}. ${isPending ? "Precisa de resposta" : "Respondida"}. Abrir conversa`}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: index * 0.03 }}
                                className="min-h-14 w-full rounded-xl border border-border-subtle bg-surface p-3 text-left transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 lg:min-h-16 lg:p-4"
                            >
                                <div className="flex items-start gap-3">
                                    {/* Avatar */}
                                    {userRole === "CLIENT" ? (
                                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 ring-2 ring-primary/20">
                                            <Dumbbell className="h-5 w-5 text-primary" />
                                        </div>
                                    ) : (
                                        <ClientAvatar
                                            name={thread.client?.name ?? "Aluno"}
                                            avatarUrl={thread.client?.authUser?.image}
                                            size="10"
                                        />
                                    )}

                                    {/* Content */}
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="font-semibold text-sm sm:text-base text-foreground truncate">
                                                {userRole === "CLIENT"
                                                    ? thread.clientTask?.title ?? "Treino"
                                                    : thread.client?.name ?? "Aluno"}
                                            </p>
                                            <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                                                <Clock aria-hidden="true" className="h-3 w-3" />
                                                {formatDate(lastMessage?.createdAt)}
                                            </span>
                                        </div>

                                        <p className="text-xs sm:text-sm text-muted-foreground truncate">
                                            {userRole === "CLIENT"
                                                ? "Chat com Personal"
                                                : thread.clientTask?.title ?? "Treino"}
                                        </p>

                                        <div className="flex items-center justify-between gap-2 mt-1">
                                            <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground/80">
                                                {lastMessage?.content
                                                    ? lastMessage.content.length > 50
                                                        ? `${lastMessage.content.slice(0, 50)}…`
                                                        : lastMessage.content
                                                    : "Sem mensagens"}
                                            </p>
                                            {isPending && (
                                                <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-500/10 px-2 py-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
                                                    <AlertCircle aria-hidden="true" className="h-3 w-3" />
                                                    Responder
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </motion.button>
                        );
                    })
                )}
            </div>
        </div>
    );
}

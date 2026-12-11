// src/features/feedback/components/FeedbackChatPanel.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useSWRConfig } from "swr";
import { motion } from "framer-motion";
import {
    Send,
    Star,
    User,
    Trash2,
    ArrowLeft,
} from "lucide-react";
import { useFeedbackContext } from "./FeedbackTabsController";
import { useFeedbackThread } from "@/features/feedback/useFeedbackThread";
import { sendFeedbackMessage, deleteThread, getThreadById, type FeedbackMessage } from "@/features/feedback/api";
import { useToast } from "@/components/ui/toast";
import { EmptyState, ErrorState } from "@/components/states/AsyncStates";

const QUICK_TEMPLATES = [
    "Parabéns! 👏",
    "Revise a postura",
    "Como foi hoje?",
    "Dor ou desconforto?",
];

export default function FeedbackChatPanel() {
    const { selectedThread, setSelectedThread, setActiveTab, triggerRefresh, userRole } = useFeedbackContext();
    const { thread, loading, error, refresh, isOffline } = useFeedbackThread(selectedThread?.id ?? null);
    const { mutate: mutateSWR } = useSWRConfig();
    const { showToast } = useToast();

    const [messages, setMessages] = useState<FeedbackMessage[]>([]);
    const [input, setInput] = useState("");
    const [sending, setSending] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [favorites] = useState<number[]>([]);
    const [hasNewMessages, setHasNewMessages] = useState(false);
    const [hasOlderMessages, setHasOlderMessages] = useState(false);
    const [messagesCursor, setMessagesCursor] = useState<number | null>(null);
    const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
    const previousThreadIdRef = useRef<number | null>(null);
    const prevMessageCountRef = useRef(0);
    const suppressAutoScrollRef = useRef(false);

    const endRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const chatTitleRef = useRef<HTMLHeadingElement>(null);

    useEffect(() => {
        if (selectedThread?.id) chatTitleRef.current?.focus();
    }, [selectedThread?.id]);

    useEffect(() => {
        if (previousThreadIdRef.current === (selectedThread?.id ?? null)) return;

        previousThreadIdRef.current = null;
        prevMessageCountRef.current = 0;
        suppressAutoScrollRef.current = false;
        setMessages([]);
        setHasNewMessages(false);
        setHasOlderMessages(false);
        setMessagesCursor(null);
    }, [selectedThread?.id]);

    // Sync messages from thread e detectar novas mensagens
    useEffect(() => {
        if (thread?.messages && thread.id === selectedThread?.id) {
            if (previousThreadIdRef.current !== thread.id) {
                previousThreadIdRef.current = thread.id;
                setMessages(thread.messages);
                setHasOlderMessages(thread.messagesHasMore ?? false);
                setMessagesCursor(thread.messagesCursor ?? null);
                prevMessageCountRef.current = thread.messages.length;
                return;
            }
            const newCount = thread.messages.length;
            const prevCount = prevMessageCountRef.current;

            // Detectar se chegou nova mensagem (não na primeira carga)
            if (prevCount > 0 && newCount > prevCount) {
                setHasNewMessages(true);
            }

            prevMessageCountRef.current = newCount;
            setMessages((previous) => [...new Map([...previous, ...thread.messages].map((message) => [message.id, message])).values()]
                .sort((a, b) => a.id - b.id));
            setHasOlderMessages((previous) => previous || (thread.messagesHasMore ?? false));
            setMessagesCursor((previous) => previous ?? thread.messagesCursor ?? null);
        }
    }, [thread?.id, thread?.messages, thread?.messagesCursor, thread?.messagesHasMore, selectedThread?.id]);

    const loadOlderMessages = async () => {
        if (!thread?.id || !messagesCursor || loadingOlderMessages) return;
        setLoadingOlderMessages(true);
        suppressAutoScrollRef.current = true;
        try {
            const page = await getThreadById(thread.id, messagesCursor);
            setMessages((previous) => [...new Map([...page.messages, ...previous].map((message) => [message.id, message])).values()]
                .sort((a, b) => a.id - b.id));
            setHasOlderMessages(page.messagesHasMore ?? false);
            setMessagesCursor(page.messagesCursor ?? null);
        } catch (error) {
            console.error("[FeedbackChatPanel] Failed to load older messages:", error);
            showToast({ variant: "error", description: "Não foi possível carregar mensagens anteriores." });
        } finally {
            setLoadingOlderMessages(false);
        }
    };

    // Auto-scroll quando chegam novas mensagens
    useEffect(() => {
        if (suppressAutoScrollRef.current) {
            suppressAutoScrollRef.current = false;
            return;
        }
        endRef.current?.scrollIntoView({ behavior: "smooth" });
        if (hasNewMessages) {
            setTimeout(() => setHasNewMessages(false), 2000);
        }
    }, [messages.length, hasNewMessages]);

    const clientName = thread?.client?.name ?? selectedThread?.client?.name ?? "Aluno";
    const taskTitle = thread?.clientTask?.title ?? selectedThread?.clientTask?.title ?? "Treino";
    const canDelete = messages.length === 0;

    // Títulos adaptados por role
    const headerTitle = userRole === "CLIENT" ? taskTitle : clientName;
    const headerSubtitle = userRole === "CLIENT" ? "Chat com Personal" : taskTitle;

    const handleSend = async (content: string) => {
        if (!selectedThread?.id || !content.trim() || sending) return;

        setSending(true);
        try {
            const newMessage = await sendFeedbackMessage({
                threadId: selectedThread.id,
                content: content.trim(),
            });
            setMessages((prev) => [...prev, newMessage]);
            setInput("");
            void refresh();
            void mutateSWR("feedback-pending-count");
            triggerRefresh();
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao enviar." });
        } finally {
            setSending(false);
        }
    };

    const handleDelete = async () => {
        if (!selectedThread?.id || !canDelete || deleting) return;

        setDeleting(true);
        try {
            await deleteThread(selectedThread.id);
            showToast({ variant: "success", description: "Conversa cancelada." });
            setSelectedThread(null);
            setActiveTab("inbox");
            triggerRefresh();
        } catch (err: unknown) {
            console.error(err);
            const apiErr = err as { data?: { message?: string } };
            const msg = apiErr?.data?.message || "Erro ao excluir.";
            showToast({ variant: "error", description: msg });
        } finally {
            setDeleting(false);
        }
    };

    const handleBack = () => {
        setSelectedThread(null);
        setActiveTab("inbox");
    };

    const isMessageFromMe = (isFromClient: boolean) => {
        if (userRole === "CLIENT") return isFromClient;
        return !isFromClient;
    };

    if (!selectedThread) {
        return (
            <EmptyState
                title="Nenhuma conversa"
                description="Selecione uma conversa para continuar."
                className="py-12 sm:py-16"
            />
        );
    }

    return (
        <div className="flex flex-col h-[calc(100vh-12rem)] sm:h-auto sm:space-y-4">
            {/* Header - Compact on mobile */}
            <div className="shrink-0 rounded-xl border border-border-subtle bg-surface p-3 lg:rounded-2xl lg:p-4">
                <div className="flex items-center gap-2 lg:gap-4">
                    {/* Back button on mobile */}
                    <button
                        type="button"
                        onClick={handleBack}
                        aria-label="Voltar para a lista de conversas"
                        className="sm:hidden flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg bg-surface-muted transition hover:bg-surface-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                        <ArrowLeft aria-hidden="true" className="h-4 w-4 text-muted-foreground" />
                    </button>

                    <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <User className="h-5 w-5 sm:h-6 sm:w-6 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                        <h2
                            ref={chatTitleRef}
                            tabIndex={-1}
                            id="feedback-chat-title"
                            className="truncate rounded font-semibold text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:text-base"
                        >
                            {headerTitle}
                        </h2>
                        <p className="text-xs sm:text-sm text-muted-foreground truncate">{headerSubtitle}</p>
                    </div>
                    <div className="shrink-0 flex items-center gap-1.5 sm:gap-2">
                        {canDelete && (
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting || isOffline}
                                aria-label="Excluir conversa vazia"
                                className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl border border-danger/30 bg-danger/10 px-3 text-sm font-medium text-danger transition hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger disabled:opacity-50"
                            >
                                <Trash2 aria-hidden="true" className="h-4 w-4" />
                                <span className="hidden sm:inline">{isOffline ? "Offline" : deleting ? "Excluindo..." : "Excluir conversa"}</span>
                            </button>
                        )}
                        {/* Real-time indicator - condensed on mobile */}
                        <span role="status" aria-label={isOffline ? "Offline: mensagens em modo somente leitura" : "Conversa atualizada automaticamente"} className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium sm:text-xs ${isOffline ? "bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-emerald-500/10 text-emerald-600"}`}>
                            <span className="relative flex h-1.5 w-1.5 sm:h-2 sm:w-2">
                                {!isOffline && <span aria-hidden="true" className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75 motion-reduce:animate-none" />}
                                <span aria-hidden="true" className={`relative inline-flex h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2 ${isOffline ? "bg-amber-500" : "bg-emerald-500"}`} />
                            </span>
                            <span aria-hidden="true" className="hidden sm:inline">{isOffline ? "Somente leitura" : "Atualização automática"}</span>
                        </span>
                    </div>
                </div>
            </div>

            {/* Quick Templates - Horizontal scroll on mobile */}
            <div className="hidden sm:flex flex-wrap gap-2 shrink-0">
                {QUICK_TEMPLATES.map((template) => (
                    <button
                        key={template}
                        type="button"
                        onClick={() => handleSend(template)}
                        disabled={sending || isOffline}
                        className="min-h-11 rounded-full border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                    >
                        {template}
                    </button>
                ))}
            </div>

            {/* Messages Area - Flex grow */}
            <div className="flex-1 rounded-xl sm:rounded-2xl border border-border-subtle bg-surface overflow-hidden flex flex-col min-h-0">
                {Boolean(error) && !loading && !isOffline && thread && (
                    <ErrorState
                        title="Não foi possível atualizar as mensagens."
                        description="As mensagens já carregadas continuam visíveis. Tente atualizar novamente."
                        onRetry={() => void refresh()}
                        className="m-3 p-3 sm:m-4"
                    />
                )}
                <div role="log" aria-label="Mensagens da conversa" aria-live="polite" aria-relevant="additions text" className="flex-1 space-y-2 overflow-y-auto p-3 lg:space-y-3 lg:p-4">
                    {hasOlderMessages && (
                        <div className="flex justify-center">
                            <button
                                type="button"
                                onClick={loadOlderMessages}
                                disabled={loadingOlderMessages || isOffline}
                                aria-busy={loadingOlderMessages}
                                className="min-h-11 rounded-lg px-4 py-2 text-sm text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                            >
                                {isOffline ? "Offline" : loadingOlderMessages ? "Carregando..." : "Carregar mensagens anteriores"}
                            </button>
                        </div>
                    )}
                    {loading && messages.length === 0 ? (
                        <div role="status" className="flex h-full items-center justify-center text-sm text-muted-foreground">
                            Carregando mensagens...
                        </div>
                    ) : Boolean(error) && !isOffline && !thread ? (
                        <ErrorState
                            title="Não foi possível carregar as mensagens."
                            description="Tente novamente para abrir esta conversa."
                            onRetry={() => void refresh()}
                        />
                    ) : messages.length === 0 ? (
                        <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
                            Envie a primeira mensagem!
                        </div>
                    ) : (
                        messages.map((m, index) => {
                            const isFromMe = isMessageFromMe(m.isFromClient);
                            const justifyClass = isFromMe ? "justify-end" : "justify-start";
                            const bubbleBg = isFromMe
                                ? "bg-primary text-primary-foreground"
                                : "bg-surface-muted text-foreground";
                            const bubbleRadius = isFromMe
                                ? "rounded-2xl rounded-tr-sm"
                                : "rounded-2xl rounded-tl-sm";

                            const currentDate = new Date(m.createdAt).toLocaleDateString("pt-BR");
                            const prevDate = messages[index - 1]
                                ? new Date(messages[index - 1].createdAt).toLocaleDateString("pt-BR")
                                : null;

                            return (
                                <div key={m.id}>
                                    {currentDate !== prevDate && (
                                        <div className="flex items-center gap-2 sm:gap-3 my-3 sm:my-4">
                                            <span className="h-px flex-1 bg-border-subtle" />
                                            <span className="text-xs uppercase tracking-wide text-muted-foreground">
                                                {new Date(m.createdAt).toLocaleDateString("pt-BR", { day: "numeric", month: "short" })}
                                            </span>
                                            <span className="h-px flex-1 bg-border-subtle" />
                                        </div>
                                    )}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                                        animate={{ opacity: 1, y: 0, scale: 1 }}
                                        transition={{ duration: 0.2 }}
                                        className={`flex ${justifyClass} mb-1.5 sm:mb-2`}
                                    >
                                        <div className={`max-w-[85%] sm:max-w-[75%] ${bubbleRadius} px-3 py-2 sm:px-4 sm:py-3 shadow-sm ${bubbleBg}`}>
                                            <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</p>
                                            <div className={`mt-1 flex items-center gap-1.5 text-xs ${!isFromMe ? "text-muted-foreground" : "opacity-70"}`}>
                                                <span>
                                                    {new Date(m.createdAt).toLocaleTimeString("pt-BR", {
                                                        hour: "2-digit",
                                                        minute: "2-digit",
                                                    })}
                                                </span>
                                                {favorites.includes(m.id) && <Star className="h-2.5 w-2.5 text-amber-400 fill-amber-400" />}
                                            </div>
                                        </div>
                                    </motion.div>
                                </div>
                            );
                        })
                    )}
                    <div ref={endRef} />
                </div>

                {/* Input - Fixed at bottom with safe area */}
                <div
                    className="shrink-0 border-t border-border-subtle bg-surface p-2.5 lg:p-4"
                    style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
                >
                    <div className="flex items-center gap-2 sm:gap-3">
                        <input
                            ref={inputRef}
                            type="text"
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            aria-label={isOffline ? "Mensagens em modo offline, somente leitura" : "Escrever uma mensagem"}
                            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && !isOffline && handleSend(input)}
                            placeholder={isOffline ? "Modo offline - somente leitura" : "Escreva..."}
                            disabled={isOffline}
                            className="min-h-11 flex-1 rounded-xl border border-border-subtle bg-surface-muted/50 px-3 py-2.5 text-sm placeholder:text-muted-foreground focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-3"
                            style={{ fontSize: "16px" }} // Prevent iOS zoom
                        />
                        <button
                            type="button"
                            onClick={() => handleSend(input)}
                            disabled={sending || !input.trim() || isOffline}
                            aria-label={sending ? "Enviando mensagem" : "Enviar mensagem"}
                            aria-busy={sending}
                            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-primary text-sm font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 sm:gap-2 sm:px-4 sm:py-3"
                        >
                            <Send aria-hidden="true" className="h-4 w-4" />
                            <span className="hidden sm:inline">{sending ? "Enviando..." : "Enviar"}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

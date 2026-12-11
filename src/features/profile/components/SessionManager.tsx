// src/features/profile/components/SessionManager.tsx
"use client";

import { useState, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import useSWR from "swr";
import {
    Monitor,
    Smartphone,
    Tablet,
    Globe,
    Trash2,
    AlertTriangle,
    Check,
    Loader2,
    RefreshCw
} from "lucide-react";

type Session = {
    id: string;
    ipAddress: string | null;
    deviceName: string | null;
    lastActive: string;
    createdAt: string;
    isCurrent: boolean;
};

const fetcher = async (url: string) => {
    const response = await fetch(url);
    const body = await response.json();

    if (!response.ok) {
        throw new Error(body.error || "Não foi possível carregar as sessões");
    }

    return body;
};

function getDeviceIcon(deviceName: string | null) {
    if (!deviceName) return <Globe className="h-5 w-5" />;

    const lower = deviceName.toLowerCase();
    if (lower.includes("mobile") || lower.includes("android") || lower.includes("iphone")) {
        return <Smartphone className="h-5 w-5" />;
    }
    if (lower.includes("tablet") || lower.includes("ipad")) {
        return <Tablet className="h-5 w-5" />;
    }
    return <Monitor className="h-5 w-5" />;
}

function formatDate(dateString: string) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Agora mesmo";
    if (diffMins < 60) return `${diffMins} min atrás`;
    if (diffHours < 24) return `${diffHours}h atrás`;
    if (diffDays < 7) return `${diffDays} dias atrás`;

    return date.toLocaleDateString("pt-BR", {
        day: "2-digit",
        month: "short",
        year: diffDays > 365 ? "numeric" : undefined,
    });
}

export default function SessionManager() {
    const { data, error, isLoading, mutate } = useSWR<{
        data?: { sessions?: Session[] };
        sessions?: Session[];
    }>(
        "/api/me/sessions",
        fetcher
    );

    const [revokingId, setRevokingId] = useState<string | null>(null);
    const [revokeAllPending, startRevokeAll] = useTransition();
    const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

    const hasSessionData = Array.isArray(data?.data?.sessions) || Array.isArray(data?.sessions);
    const sessions: Session[] = data?.data?.sessions || data?.sessions || [];

    async function revokeSession(sessionId: string) {
        setRevokingId(sessionId);
        setMessage(null);

        try {
            const res = await fetch(`/api/me/sessions/${sessionId}`, { method: "DELETE" });
            const json = await res.json();

            if (res.ok) {
                setMessage({ type: "success", text: "Sessão revogada com sucesso" });
                mutate();
            } else {
                setMessage({ type: "error", text: json.error || "Falha ao revogar sessão" });
            }
        } catch {
            setMessage({ type: "error", text: "Erro de conexão" });
        } finally {
            setRevokingId(null);
        }
    }

    function revokeAllOtherSessions() {
        setMessage(null);

        startRevokeAll(async () => {
            try {
                const res = await fetch("/api/me/sessions", { method: "DELETE" });
                const json = await res.json();

                if (res.ok) {
                    setMessage({
                        type: "success",
                        text: json.message || `${json.revokedCount} sessão(ões) revogada(s)`
                    });
                    mutate();
                } else {
                    setMessage({ type: "error", text: json.error || "Falha ao revogar sessões" });
                }
            } catch {
                setMessage({ type: "error", text: "Erro de conexão" });
            }
        });
    }

    const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;
    const currentSessionsCount = sessions.length - otherSessionsCount;

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border-subtle bg-surface shadow-sm"
        >
            {/* Header */}
            <header className="flex items-start justify-between gap-4 border-b border-border-subtle/60 px-5 py-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <Monitor className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-foreground">Sessões ativas</p>
                        <p className="text-xs text-muted-foreground">
                            Veja dispositivos conectados e encerre acessos que não reconhece.
                        </p>
                        {hasSessionData && !error && (
                            <p className="mt-1 text-xs font-medium text-primary">
                                {currentSessionsCount} neste dispositivo · {otherSessionsCount} em outros
                            </p>
                        )}
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => mutate()}
                    disabled={isLoading}
                    aria-label="Atualizar lista de sessões"
                    aria-busy={isLoading}
                    className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border-subtle bg-surface text-muted-foreground transition hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
                >
                    <RefreshCw aria-hidden="true" className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                </button>
            </header>

            {/* Content */}
            <div className="p-5 space-y-4">
                {/* Message */}
                <AnimatePresence>
                    {message && (
                        <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            role={message.type === "success" ? "status" : "alert"}
                            className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${message.type === "success"
                                ? "bg-emerald-500/10 text-emerald-600 border border-emerald-500/20"
                                : "bg-danger/10 text-danger border border-danger/20"
                                }`}
                        >
                            {message.type === "success" ? (
                                <Check className="h-4 w-4" />
                            ) : (
                                <AlertTriangle className="h-4 w-4" />
                            )}
                            {message.text}
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Loading */}
                {isLoading && (
                    <div role="status" className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                        <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-primary" />
                        Carregando sessões ativas...
                    </div>
                )}

                {/* Error */}
                {error && !isLoading && (
                    <div role="alert" className="flex flex-col items-center justify-center py-8 text-center">
                        <AlertTriangle className="h-8 w-8 text-amber-500 mb-2" />
                        <p className="text-sm text-muted-foreground">
                            {hasSessionData
                                ? "Não foi possível atualizar. Mostrando as sessões salvas."
                                : "Não foi possível carregar as sessões"}
                        </p>
                        <button
                            type="button"
                            onClick={() => mutate()}
                            className="mt-2 inline-flex min-h-11 items-center rounded-lg px-3 text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                            Tentar novamente
                        </button>
                    </div>
                )}

                {/* Empty */}
                {!isLoading && hasSessionData && sessions.length === 0 && (
                    <div role="status" className="flex flex-col items-center justify-center py-8 text-center">
                        <Monitor aria-hidden="true" className="mb-2 h-8 w-8 text-muted-foreground/50" />
                        <p className="text-sm text-muted-foreground">
                            Nenhuma sessão ativa encontrada
                        </p>
                    </div>
                )}

                {/* Sessions List */}
                {!isLoading && hasSessionData && sessions.length > 0 && (
                    <ul aria-label="Dispositivos conectados à sua conta" className="space-y-3">
                        {sessions.map((session) => (
                            <motion.li
                                key={session.id}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                className={`flex items-center justify-between gap-4 rounded-xl border p-4 transition ${session.isCurrent
                                    ? "border-primary/30 bg-primary/5"
                                    : "border-border-subtle bg-surface-muted/30 hover:border-border-subtle/80"
                                    }`}
                            >
                                <div className="flex items-center gap-3">
                                    <div aria-hidden="true" className={`flex h-10 w-10 items-center justify-center rounded-lg ${session.isCurrent
                                        ? "bg-primary/20 text-primary"
                                        : "bg-surface-muted text-muted-foreground"
                                        }`}>
                                        {getDeviceIcon(session.deviceName)}
                                    </div>

                                    <div>
                                        <div className="flex items-center gap-2">
                                            <p className="text-sm font-medium text-foreground">
                                                {session.deviceName || "Dispositivo desconhecido"}
                                            </p>
                                            {session.isCurrent && (
                                                <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                                                    Este dispositivo
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                            {session.ipAddress && (
                                                <>
                                                    <span>{session.ipAddress}</span>
                                                    <span>•</span>
                                                </>
                                            )}
                                            <span>Ativo {formatDate(session.lastActive)}</span>
                                        </div>
                                    </div>
                                </div>

                                {!session.isCurrent && (
                                    <button
                                        type="button"
                                        onClick={() => revokeSession(session.id)}
                                        disabled={revokingId === session.id}
                                        aria-label={`${revokingId === session.id ? "Encerrando" : "Encerrar"} sessão: ${session.deviceName || "Dispositivo desconhecido"}`}
                                        className="flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-danger/30 bg-danger/10 text-danger transition hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger disabled:opacity-50"
                                    >
                                        {revokingId === session.id ? (
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                        ) : (
                                            <Trash2 className="h-4 w-4" />
                                        )}
                                    </button>
                                )}
                            </motion.li>
                        ))}
                    </ul>
                )}

                {/* Revoke All Button */}
                {!isLoading && !error && otherSessionsCount > 0 && (
                    <div className="pt-4 border-t border-border-subtle/60">
                        {confirmRevokeAll && (
                            <p role="status" className="mb-3 text-center text-sm text-amber-700 dark:text-amber-400">
                                Confirme para desconectar {otherSessionsCount} {otherSessionsCount === 1 ? "outro dispositivo" : "outros dispositivos"}.
                            </p>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                if (confirmRevokeAll) {
                                    setConfirmRevokeAll(false);
                                    revokeAllOtherSessions();
                                } else {
                                    setConfirmRevokeAll(true);
                                }
                            }}
                            disabled={revokeAllPending}
                            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-medium text-danger transition hover:bg-danger/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2 disabled:opacity-50"
                        >
                            {revokeAllPending ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                                <Trash2 className="h-4 w-4" />
                            )}
                            {confirmRevokeAll
                                ? `Confirmar encerramento (${otherSessionsCount})`
                                : `Encerrar outras sessões (${otherSessionsCount})`}
                        </button>
                        {confirmRevokeAll ? (
                            <button
                                type="button"
                                onClick={() => setConfirmRevokeAll(false)}
                                className="mt-2 flex min-h-11 w-full items-center justify-center rounded-lg px-4 text-sm text-muted-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                Cancelar
                            </button>
                        ) : (
                            <p className="mt-2 text-center text-xs text-muted-foreground">
                                Isso desconectará você de todos os outros dispositivos.
                            </p>
                        )}
                    </div>
                )}
            </div>
        </motion.div>
    );
}

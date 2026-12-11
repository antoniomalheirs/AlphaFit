
// src/features/clients/components/ClientGrid.tsx
"use client";

import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useMemo, useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import { Search, Mail, Phone, Edit3, Trash2, Send, Power, WifiOff, CloudOff } from "lucide-react";
import { useDebounce } from "@/hooks/useDebounce";
import { useClients } from "@/features/clients/useClients";
import { deleteClient, updateClientActive, sendClientLogin } from "@/features/clients/api";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/toast";
import { EmptyState, SkeletonCardGrid } from "@/components/states/AsyncStates";
import ClientListErrorState from "@/features/clients/components/ClientListErrorState";
import ClientResultsCount from "@/features/clients/components/ClientResultsCount";
import { ClientAvatar } from "@/components/ui/ClientAvatar";
import { SwipeableListItem, PRESET_ACTIONS } from "@/components/ui/SwipeableListItem";
import type { ClientWithStats as Client } from "@/features/clients/types";

const ClientDetailDrawer = dynamic(() => import("./ClientDetailDrawer"), { ssr: false });

export default function ClientGrid() {
    const { showToast } = useToast();
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();

    const [searchQuery, setSearchQuery] = useState(searchParams.get("q") ?? "");
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");

    // Live search with debounce
    const debouncedQuery = useDebounce(searchQuery, 300);

    // Sync URL with debounced query
    useEffect(() => {
        const currentQ = searchParams.get("q") ?? "";
        if (currentQ === debouncedQuery) return;

        const params = new URLSearchParams(searchParams);
        if (debouncedQuery) {
            params.set("q", debouncedQuery);
        } else {
            params.delete("q");
        }
        router.replace(`${pathname}?${params.toString()}`, { scroll: false });
    }, [debouncedQuery, pathname, router, searchParams]);

    const { clients, hasData, loading, error, refresh, isOffline, isStale } = useClients({
        limit: 1000,
        q: debouncedQuery.trim() || undefined,
        statsMode: "counts",
    });

    // Drawer state
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [drawerOpen, setDrawerOpen] = useState(false);

    // Actions loading states
    const [sendingLoginId, setSendingLoginId] = useState<number | null>(null);
    const [togglingActiveId, setTogglingActiveId] = useState<number | null>(null);
    const [pendingConfirmation, setPendingConfirmation] = useState<{
        type: "delete" | "send-login";
        client: Client;
    } | null>(null);
    const [confirmationBusy, setConfirmationBusy] = useState(false);

    const filteredClients = useMemo(() => {
        let result = clients;

        // 1. Filter by Status
        if (statusFilter !== "all") {
            result = result.filter((c) =>
                statusFilter === "active" ? c.active : !c.active
            );
        }

        // 2. Filter by Search (Client-side)
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            result = result.filter((c) =>
                c.name.toLowerCase().includes(q) ||
                (c.email && c.email.toLowerCase().includes(q)) ||
                (c.phone && c.phone.includes(q))
            );
        }

        return result;
    }, [clients, statusFilter, searchQuery]);

    // Stats
    const totalClients = clients.length;
    const activeClients = useMemo(() => clients.filter((c) => c.active).length, [clients]);
    const avgCompletion = useMemo(() => {
        const withStats = clients.filter((c) => c.taskStats && c.taskStats.total > 0);
        if (withStats.length === 0) return 0;
        const sum = withStats.reduce((acc, c) => {
            const pct = c.taskStats!.total > 0 ? c.taskStats!.done / c.taskStats!.total : 0;
            return acc + pct;
        }, 0);
        return Math.round((sum / withStats.length) * 100);
    }, [clients]);

    const handleClearSearch = () => {
        setSearchQuery("");
    };

    const handleOpenDrawer = (client: Client) => {
        setSelectedClient(client);
        setDrawerOpen(true);
    };

    const handleCloseDrawer = () => {
        setDrawerOpen(false);
        setSelectedClient(null);
    };

    const handleSendLogin = (client: Client) => {
        if (!client.email) {
            showToast({ variant: "error", description: "Este aluno não possui e-mail cadastrado." });
            return;
        }

        setPendingConfirmation({ type: "send-login", client });
    };

    const handleToggleActive = async (client: Client) => {
        setTogglingActiveId(client.id);
        try {
            await updateClientActive(client.id, !client.active);
            await refresh();
            showToast({
                variant: "success",
                description: client.active ? "Aluno desativado." : "Aluno ativado.",
            });
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao atualizar status." });
        } finally {
            setTogglingActiveId(null);
        }
    };

    const handleDelete = (client: Client) => {
        setPendingConfirmation({ type: "delete", client });
    };

    const handleConfirmAction = async () => {
        if (!pendingConfirmation) return;

        const { type, client } = pendingConfirmation;
        setConfirmationBusy(true);

        if (type === "send-login") {
            setSendingLoginId(client.id);
            try {
                const result = await sendClientLogin(client.id);
                showToast({ variant: "success", description: `E-mail enviado para ${result.sentTo ?? client.email}.` });
            } catch (err) {
                console.error(err);
                showToast({ variant: "error", description: "Erro ao enviar e-mail." });
            } finally {
                setSendingLoginId(null);
            }
        } else {
            try {
                await deleteClient(client.id);
                await refresh();
                showToast({ variant: "success", description: "Aluno excluído." });
            } catch (err) {
                console.error(err);
                showToast({ variant: "error", description: "Erro ao excluir aluno." });
            }
        }

        setConfirmationBusy(false);
        setPendingConfirmation(null);
    };

    if (loading) {
        return (
            <div className="space-y-4 sm:space-y-6">
                <div aria-hidden="true" className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
                    {[1, 2, 3, 4].map((item) => (
                        <div
                            key={item}
                            className={`h-24 rounded-xl border border-border-subtle bg-surface animate-pulse sm:w-28 ${item === 4 ? "sm:w-32" : ""}`}
                        />
                    ))}
                </div>
                <div aria-hidden="true" className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4 sm:flex-row sm:items-center">
                    <div className="h-11 flex-1 rounded-xl bg-surface-muted animate-pulse" />
                    <div className="flex gap-2">
                        {[1, 2, 3].map((item) => (
                            <div key={item} className="h-11 w-20 shrink-0 rounded-full bg-surface-muted animate-pulse" />
                        ))}
                    </div>
                </div>
                <SkeletonCardGrid cards={6} />
            </div>
        );
    }

    if (error && !hasData) {
        return <ClientListErrorState onRetry={() => void refresh()} />;
    }

    return (
        <>
            <div className="compact-stack">
                {/* Offline Banner */}
                {isOffline && (
                    <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-amber-600 dark:text-amber-400">
                        <WifiOff className="h-5 w-5 flex-shrink-0" />
                        <div>
                            <p className="text-sm font-medium">Você está offline</p>
                            <p className="text-xs opacity-80">Mostrando dados salvos. Ações de edição estão desabilitadas.</p>
                        </div>
                    </div>
                )}
                {/* Stale data indicator (when online but using cached data) */}
                {!isOffline && isStale && (
                    <div className="flex items-center gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-blue-600 dark:text-blue-400">
                        <CloudOff className="h-5 w-5 flex-shrink-0" />
                        <p className="text-sm">Usando dados em cache. Atualizando...</p>
                    </div>
                )}

                {/* Summary metrics */}
                <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
                    <div className="flex min-h-24 flex-col justify-between rounded-xl border border-border-subtle bg-surface p-3 sm:w-28">
                        <p className="text-2xl font-bold text-foreground">{totalClients}</p>
                        <p className="text-xs text-muted-foreground">{searchQuery.trim() ? "Encontrados" : "Total"}</p>
                    </div>
                    <div className="flex min-h-24 flex-col justify-between rounded-xl border border-border-subtle bg-surface p-3 sm:w-28">
                        <p className="text-2xl font-bold text-emerald-500">{activeClients}</p>
                        <p className="text-xs text-muted-foreground">Ativos</p>
                    </div>
                    <div className="flex min-h-24 flex-col justify-between rounded-xl border border-border-subtle bg-surface p-3 sm:w-28">
                        <p className="text-2xl font-bold text-muted-foreground">{totalClients - activeClients}</p>
                        <p className="text-xs text-muted-foreground">Inativos</p>
                    </div>
                    <div className="flex min-h-24 flex-col justify-between rounded-xl border border-border-subtle bg-surface p-3 sm:w-32">
                        <p className="text-2xl font-bold text-sky-500">{avgCompletion}%</p>
                        <p className="text-xs text-muted-foreground">Média de conclusão</p>
                    </div>
                </div>

                {/* Search & Filter */}
                <div className="flex flex-col items-stretch gap-2 rounded-2xl border border-border-subtle bg-surface p-3 sm:flex-row sm:items-center lg:gap-3 lg:p-4">
                    <div className="flex flex-1 items-center gap-2">
                        <div className="relative flex-1">
                            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                aria-label="Buscar alunos por nome, e-mail ou telefone"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Nome, e-mail ou telefone"
                                className="pl-10 h-11 text-base sm:text-sm"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={handleClearSearch}
                                    aria-label="Limpar busca"
                                    className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    <XIcon className="h-4 w-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Status filter - Scrollable on mobile */}
                    <div role="group" aria-label="Filtrar alunos por status" className="flex gap-2 overflow-x-auto pb-1 -mb-1 sm:pb-0 sm:mb-0 scrollbar-none">
                        {(["all", "active", "inactive"] as const).map((status) => (
                            <button
                                key={status}
                                type="button"
                                onClick={() => setStatusFilter(status)}
                                aria-pressed={statusFilter === status}
                                className={`min-h-11 rounded-full border px-4 py-2 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${statusFilter === status
                                    ? "border-primary bg-primary/10 text-primary"
                                    : "border-border-subtle bg-transparent text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                                    }`}
                            >
                                {status === "all" ? "Todos" : status === "active" ? "Ativos" : "Inativos"}
                            </button>
                        ))}
                    </div>
                </div>

                {filteredClients.length > 0 && (
                    <ClientResultsCount count={filteredClients.length} total={clients.length} />
                )}

                {/* Clients Grid */}
                {filteredClients.length === 0 ? (
                    <EmptyState
                        title="Nenhum aluno encontrado"
                        description={
                            searchQuery.trim()
                                ? "Nenhum aluno corresponde à busca atual."
                                : clients.length === 0
                                    ? "Cadastre seu primeiro aluno para começar."
                                : "Ajuste a busca ou filtros para ver mais resultados."
                        }
                        primaryAction={
                            clients.length > 0 ? (
                                <Button variant="outline" onClick={() => { setSearchQuery(""); setStatusFilter("all"); }}>
                                    Limpar busca e filtros
                                </Button>
                            ) : undefined
                        }
                        className="py-10 lg:py-16"
                    />
                ) : (
                    <>
                        {/* Mobile: Swipeable cards */}
                        <div className="lg:hidden space-y-3">
                            {filteredClients.map((client, index) => {
                                const total = client.taskStats?.total ?? 0;
                                const done = client.taskStats?.done ?? 0;
                                const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                                return (
                                    <SwipeableListItem
                                        key={client.id}
                                        leftActions={isOffline ? [] : [
                                            PRESET_ACTIONS.edit(() => handleOpenDrawer(client)),
                                            PRESET_ACTIONS.delete(() => handleDelete(client)),
                                        ]}
                                        className="rounded-2xl"
                                        disabled={isOffline}
                                    >
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: index * 0.03, duration: 0.2 }}
                                            className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface p-4 shadow-sm"
                                        >
                                            {/* Header */}
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <ClientAvatar
                                                        name={client.name}
                                                        avatarUrl={client.avatarUrl}
                                                        size="12"
                                                    />
                                                    <div className="min-w-0">
                                                        <h3 className="text-base font-semibold text-foreground truncate">{client.name}</h3>
                                                        <p className="text-xs text-muted-foreground truncate">
                                                            Desde {new Date(client.createdAt).toLocaleDateString("pt-BR")}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className={`badge shrink-0 ${client.active ? "badge-status-active" : "badge-status-inactive"}`}>
                                                    {client.active ? "Ativo" : "Inativo"}
                                                </span>
                                            </div>

                                            {/* Contact Info */}
                                            <div className="space-y-1.5 text-sm">
                                                {client.email && (
                                                    <div className="flex items-center gap-2 text-muted-foreground truncate">
                                                        <Mail className="h-3.5 w-3.5 shrink-0" />
                                                        <span className="truncate">{client.email}</span>
                                                    </div>
                                                )}
                                                {client.phone && (
                                                    <div className="flex items-center gap-2 text-muted-foreground truncate">
                                                        <Phone className="h-3.5 w-3.5 shrink-0" />
                                                        <span className="truncate">{client.phone}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Progress */}
                                            {total > 0 ? (
                                                <div className="space-y-2 rounded-xl bg-surface-muted/50 p-3">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-muted-foreground">{done}/{total} tarefas</span>
                                                        <span className="font-semibold text-foreground">{pct}%</span>
                                                    </div>
                                                    <div className="h-2 overflow-hidden rounded-full bg-border-subtle/60">
                                                        <div
                                                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all"
                                                            style={{ width: `${pct}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="rounded-xl bg-surface-muted/50 p-3 text-center text-xs text-muted-foreground">
                                                    Sem tarefas ainda
                                                </div>
                                            )}

                                            {/* Quick actions (Send Login, Toggle Active) */}
                                            <div className="flex items-center gap-2 pt-2 border-t border-border-subtle">
                                                {client.email && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSendLogin(client)}
                                                        disabled={isOffline || sendingLoginId === client.id}
                                                        aria-label={`Enviar convite de acesso para ${client.name}`}
                                                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-400 transition hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                                                        title={isOffline ? "Sem conexão" : undefined}
                                                    >
                                                        <Send className="h-3.5 w-3.5" />
                                                        Enviar Login
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleActive(client)}
                                                    disabled={isOffline || togglingActiveId === client.id}
                                                    aria-label={`${client.active ? "Desativar" : "Ativar"} ${client.name}`}
                                                    className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-medium text-muted-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                                                    title={isOffline ? "Sem conexão" : undefined}
                                                >
                                                    <Power className="h-3.5 w-3.5" />
                                                    {client.active ? "Desativar" : "Ativar"}
                                                </button>
                                            </div>

                                            {/* Swipe hint */}
                                            <p className="text-[10px] text-muted-foreground/50 text-center">
                                                ← Arraste para editar ou excluir
                                            </p>
                                        </motion.div>
                                    </SwipeableListItem>
                                );
                            })}
                        </div>

                        {/* Desktop: Grid layout */}
                        <div className="hidden lg:grid gap-4 grid-cols-1 lg:grid-cols-3 xl:grid-cols-4">
                            {filteredClients.map((client, index) => {
                                const total = client.taskStats?.total ?? 0;
                                const done = client.taskStats?.done ?? 0;
                                const pct = total > 0 ? Math.round((done / total) * 100) : 0;

                                return (
                                    <motion.div
                                        key={client.id}
                                        initial={{ opacity: 0, y: 20 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: index * 0.03, duration: 0.2 }}
                                        className="group relative flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-3 shadow-sm transition-all hover:border-primary/40 hover:shadow-lg active:scale-[0.99] lg:gap-4 lg:p-5"
                                    >
                                        {/* Header */}
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <ClientAvatar
                                                    name={client.name}
                                                    avatarUrl={client.avatarUrl}
                                                    size="12"
                                                />
                                                <div className="min-w-0">
                                                    <h3 className="text-base font-semibold text-foreground truncate">{client.name}</h3>
                                                    <p className="text-xs text-muted-foreground truncate">
                                                        Desde {new Date(client.createdAt).toLocaleDateString("pt-BR")}
                                                    </p>
                                                </div>
                                            </div>
                                            <span className={`badge shrink-0 ${client.active ? "badge-status-active" : "badge-status-inactive"}`}>
                                                {client.active ? "Ativo" : "Inativo"}
                                            </span>
                                        </div>

                                        {/* Contact Info */}
                                        <div className="space-y-1.5 text-sm">
                                            {client.email && (
                                                <div className="flex items-center gap-2 text-muted-foreground truncate">
                                                    <Mail className="h-3.5 w-3.5 shrink-0" />
                                                    <span className="truncate">{client.email}</span>
                                                </div>
                                            )}
                                            {client.phone && (
                                                <div className="flex items-center gap-2 text-muted-foreground truncate">
                                                    <Phone className="h-3.5 w-3.5 shrink-0" />
                                                    <span className="truncate">{client.phone}</span>
                                                </div>
                                            )}
                                        </div>

                                        {/* Progress */}
                                        {total > 0 ? (
                                            <div className="space-y-2 rounded-xl bg-surface-muted/50 p-3">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="text-muted-foreground">{done}/{total} tarefas</span>
                                                    <span className="font-semibold text-foreground">{pct}%</span>
                                                </div>
                                                <div className="h-2 overflow-hidden rounded-full bg-border-subtle/60">
                                                    <div
                                                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all"
                                                        style={{ width: `${pct}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="rounded-xl bg-surface-muted/50 p-3 text-center text-xs text-muted-foreground">
                                                Sem tarefas ainda
                                            </div>
                                        )}

                                        {/* Actions */}
                                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border-subtle mt-auto">
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => handleOpenDrawer(client)}
                                                className="gap-1.5 flex-1 h-9"
                                                disabled={isOffline}
                                                title={isOffline ? "Sem conexão" : undefined}
                                            >
                                                <Edit3 className="h-3.5 w-3.5" />
                                                Editar
                                            </Button>
                                            {client.email && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleSendLogin(client)}
                                                    disabled={isOffline || sendingLoginId === client.id}
                                                    aria-label={`Enviar convite de acesso para ${client.name}`}
                                                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-500/10 text-emerald-400 transition hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                                                    title={isOffline ? "Sem conexão" : "Enviar Login"}
                                                >
                                                    <Send className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleToggleActive(client)}
                                                disabled={isOffline || togglingActiveId === client.id}
                                                aria-label={`${client.active ? "Desativar" : "Ativar"} ${client.name}`}
                                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border-subtle bg-surface text-muted-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                                                title={isOffline ? "Sem conexão" : (client.active ? "Desativar" : "Ativar")}
                                            >
                                                <Power className="h-3.5 w-3.5" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(client)}
                                                disabled={isOffline}
                                                aria-label={`Excluir ${client.name}`}
                                                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-red-500/10 hover:text-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
                                                title={isOffline ? "Sem conexão" : "Excluir"}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </>
                )}
            </div>

            {/* Detail Drawer */}
            <ClientDetailDrawer
                open={drawerOpen}
                onClose={handleCloseDrawer}
                client={selectedClient}
                onSaved={() => {
                    handleCloseDrawer();
                    void refresh();
                }}
            />
            {pendingConfirmation && (
                <ConfirmDialog
                    key={`${pendingConfirmation.type}-${pendingConfirmation.client.id}`}
                    open
                    title={pendingConfirmation.type === "delete" ? "Excluir aluno?" : "Enviar dados de acesso?"}
                    description={pendingConfirmation.type === "delete"
                        ? `Tem certeza que deseja excluir ${pendingConfirmation.client.name}? Esta ação não pode ser desfeita.`
                        : `Deseja enviar os dados de acesso de ${pendingConfirmation.client.name} para ${pendingConfirmation.client.email}?`}
                    confirmLabel={pendingConfirmation.type === "delete" ? "Excluir aluno" : "Enviar dados"}
                    busyLabel={pendingConfirmation.type === "delete" ? "Excluindo…" : "Enviando…"}
                    tone={pendingConfirmation.type === "delete" ? "danger" : "primary"}
                    busy={confirmationBusy}
                    onConfirm={handleConfirmAction}
                    onCancel={() => setPendingConfirmation(null)}
                />
            )}
        </>
    );
}

function XIcon({ className }: { className?: string }) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
        >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
        </svg>
    )
}

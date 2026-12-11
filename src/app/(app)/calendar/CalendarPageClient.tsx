// src/app/(app)/calendar/CalendarPageClient.tsx
"use client";

import { useState, useMemo } from "react";
import dynamic from "next/dynamic";
import useSWR from "swr";
import { motion } from "framer-motion";
import Link from "next/link";
import { Filter, Loader2, UserPlus, Wand2 } from "lucide-react";
import TrainingCalendar, { type CalendarSession } from "@/features/tasks/components/TrainingCalendar";
import PageHeader from "@/components/PageHeader";
import { APP_PAGE_CONTAINER_CLASS } from "@/components/appPageContainer";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/states/AsyncStates";
import type { TrainingSession } from "@/features/tasks/types";
import type { Role } from "@/generated/prisma/client";

const SessionModal = dynamic(
    () => import("@/features/tasks/components/SessionModal"),
    { ssr: false }
);
const GenerateSessionsModal = dynamic(
    () => import("@/features/tasks/components/GenerateSessionsModal"),
    { ssr: false }
);

type CalendarPageClientProps = {
    userRole?: Role;
};

type Client = {
    id: number;
    name: string;
};

async function fetcher(url: string) {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Erro ao carregar");
    return res.json();
}

export default function CalendarPageClient({ userRole }: CalendarPageClientProps) {
    const isProvider = userRole === "PROVIDER" || userRole === "ADMIN";

    // Estado do modal
    const [modalOpen, setModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState<"create" | "edit" | "view">("create");
    const [selectedSession, setSelectedSession] = useState<CalendarSession | null>(null);
    const [selectedDate, setSelectedDate] = useState<Date | null>(null);
    const [selectedClientId, setSelectedClientId] = useState<number | null>(null);

    // Filtro de cliente (apenas para providers)
    const [filterClientId, setFilterClientId] = useState<number | null>(null);

    // Modal de gerar sessões
    const [generateModalOpen, setGenerateModalOpen] = useState(false);
    const [calendarRefreshTrigger, setCalendarRefreshTrigger] = useState(0);

    // Carregar lista de clientes (para providers)
    const {
        data: clients,
        error: clientsError,
        isLoading: isLoadingClients,
        mutate: refreshClients,
    } = useSWR<{ items: Client[] } | Client[]>(
        isProvider ? "/api/clients" : null,
        fetcher
    );

    const clientList = useMemo(() => {
        if (!clients) return [];
        // API pode retornar { ok, data: [...] } ou diretamente [...]
        const data = 'data' in clients ? clients.data : clients;
        return Array.isArray(data) ? data : (data as { items?: Client[] })?.items || [];
    }, [clients]);

    // Handlers
    const handleSessionClick = (session: CalendarSession) => {
        setSelectedSession(session);
        setModalMode("edit");
        setModalOpen(true);
    };

    const handleAddSession = (date: Date) => {
        setSelectedDate(date);
        setSelectedSession(null);
        setModalMode("create");
        setSelectedClientId(filterClientId);
        setModalOpen(true);
    };

    const handleModalClose = () => {
        setModalOpen(false);
        setSelectedSession(null);
        setSelectedDate(null);
    };

    return (
        <div className={APP_PAGE_CONTAINER_CLASS}>
            <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
            >
                <PageHeader
                    eyebrow="Agenda de treinos"
                    title="Calendário de Treinos"
                    description="Visualize e gerencie todos os treinos agendados"
                    rightSlot={
                        isProvider && (
                            <Button
                                onClick={() => setGenerateModalOpen(true)}
                                className="gap-2"
                            >
                                <Wand2 className="w-4 h-4" />
                                Gerar Sessões
                            </Button>
                        )
                    }
                />
            </motion.div>

            {/* Filtro e estado de alunos (para providers) */}
            {isProvider && (
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                >
                    {clientsError ? (
                        <ErrorState
                            title="Não foi possível carregar os alunos para o filtro."
                            description="O calendário continua disponível. Tente atualizar a lista para filtrar ou agendar por aluno."
                            onRetry={() => void refreshClients()}
                        />
                    ) : isLoadingClients ? (
                        <div role="status" aria-live="polite" className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
                            <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                            Carregando alunos para o filtro…
                        </div>
                    ) : clientList.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Filter aria-hidden="true" className="h-4 w-4" />
                                <label htmlFor="calendar-client-filter">Filtrar por aluno</label>
                            </div>

                            <select
                                id="calendar-client-filter"
                                value={filterClientId ?? ""}
                                onChange={(e) => setFilterClientId(e.target.value ? Number(e.target.value) : null)}
                                className="min-h-11 w-full max-w-sm rounded-lg border border-border-subtle bg-surface px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <option value="">Todos os alunos</option>
                                {clientList.map((client) => (
                                    <option key={client.id} value={client.id}>
                                        {client.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-muted/30 px-4 py-3">
                            <p className="text-sm text-muted-foreground">Cadastre um aluno para vincular sessões do calendário.</p>
                            <Link
                                href="/clients"
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <UserPlus aria-hidden="true" className="h-4 w-4" />
                                Cadastrar aluno
                            </Link>
                        </div>
                    )}
                </motion.div>
            )}

            {/* Calendário principal */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="bg-surface border border-border-subtle rounded-2xl p-4 sm:p-6 shadow-lg"
            >
                <TrainingCalendar
                    clientId={filterClientId || undefined}
                    refreshTrigger={calendarRefreshTrigger}
                    onSessionClick={handleSessionClick}
                    onAddSession={isProvider && filterClientId ? handleAddSession : undefined}
                    emptyStateDescription={
                        isProvider
                            ? filterClientId
                                ? "Este aluno ainda não tem sessões agendadas. Selecione uma data para criar a primeira sessão."
                                : clientList.length === 0
                                    ? "Não há alunos cadastrados para vincular sessões."
                                    : "Nenhuma sessão encontrada. Use o filtro para visualizar a agenda de um aluno específico."
                            : "As sessões agendadas pelo seu treinador aparecerão aqui."
                    }
                    showClientName={!filterClientId}
                />
            </motion.div>

            {/* Legenda */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className="flex flex-wrap justify-center gap-4 text-sm text-muted-foreground"
            >
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-blue-500" />
                    <span>Agendado</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-green-500" />
                    <span>Concluído</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-amber-500" />
                    <span>Pulado</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-purple-500" />
                    <span>Reagendado</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500" />
                    <span>Cancelado</span>
                </div>
            </motion.div>

            {/* Modal de Sessão */}
            <SessionModal
                isOpen={modalOpen}
                onClose={handleModalClose}
                onSave={() => {
                    setCalendarRefreshTrigger((current) => current + 1);
                }}
                session={selectedSession as TrainingSession | null}
                clientId={selectedClientId || filterClientId || undefined}
                defaultDate={selectedDate || undefined}
                mode={modalMode}
                userRole={userRole}
            />

            {/* Modal de Gerar Sessões */}
            {isProvider && (
                <GenerateSessionsModal
                    isOpen={generateModalOpen}
                    onClose={() => setGenerateModalOpen(false)}
                    onSuccess={() => {
                        setGenerateModalOpen(false);
                        setCalendarRefreshTrigger((current) => current + 1);
                    }}
                    clients={clientList}
                />
            )}
        </div>
    );
}

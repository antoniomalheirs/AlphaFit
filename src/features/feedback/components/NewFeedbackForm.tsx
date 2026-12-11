// src/features/feedback/components/NewFeedbackForm.tsx
"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Search, User, Dumbbell, MessageSquare } from "lucide-react";
import { useClients } from "@/features/clients/useClients";
import { useClientTasks } from "@/features/tasks/useClientTasks";
import { useFeedbackContext } from "./FeedbackTabsController";
import { findOrCreateThread } from "@/features/feedback/api";
import { useToast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, SkeletonCardGrid } from "@/components/states/AsyncStates";
import { useOnlineStatus } from "@/hooks/useOffline";

export default function NewFeedbackForm() {
    const { setSelectedThread, triggerRefresh } = useFeedbackContext();
    const { showToast } = useToast();
    const isOnline = useOnlineStatus();
    const [step, setStep] = useState<"client" | "task">("client");
    const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
    const [search, setSearch] = useState("");
    const [creating, setCreating] = useState(false);
    const clientStepHeadingRef = useRef<HTMLHeadingElement>(null);
    const taskStepHeadingRef = useRef<HTMLHeadingElement>(null);
    const previousStepRef = useRef(step);

    useEffect(() => {
        if (previousStepRef.current === step) return;
        previousStepRef.current = step;
        (step === "client" ? clientStepHeadingRef : taskStepHeadingRef).current?.focus();
    }, [step]);

    const {
        clients,
        hasData: hasClientsData,
        loading: loadingClients,
        error: clientsError,
        refresh: refreshClients,
    } = useClients();
    const {
        tasks,
        hasData: hasTasksData,
        loading: loadingTasks,
        error: tasksError,
        refresh: refreshTasks,
    } = useClientTasks(selectedClientId ?? 0);

    const filteredClients = useMemo(() => {
        if (!search.trim()) return clients;
        return clients.filter((c) =>
            c.name?.toLowerCase().includes(search.toLowerCase())
        );
    }, [clients, search]);

    const selectedClient = useMemo(() => {
        return clients.find((c) => c.id === selectedClientId);
    }, [clients, selectedClientId]);

    const handleClientSelect = (clientId: number) => {
        setSelectedClientId(clientId);
        setStep("task");
        setSearch("");
    };

    const handleTaskSelect = async (taskId: number) => {
        if (!selectedClientId || !selectedClient) return;

        setCreating(true);
        try {
            const thread = await findOrCreateThread({
                clientId: selectedClientId,
                trainerId: selectedClient.ownerId,
                clientTaskId: taskId,
            });

            showToast({ variant: "success", description: "Conversa iniciada!" });
            setSelectedThread(thread);
            triggerRefresh();
        } catch (err) {
            console.error(err);
            showToast({ variant: "error", description: "Erro ao iniciar conversa." });
        } finally {
            setCreating(false);
        }
    };

    const handleBack = () => {
        setStep("client");
        setSelectedClientId(null);
        setSearch("");
    };

    return (
        <div className="space-y-6">
            {/* Steps Indicator */}
            <div role="group" aria-label="Etapas da nova conversa" className="flex items-center gap-4">
                <div
                    role="group"
                    aria-label="Etapa 1: selecionar aluno"
                    aria-current={step === "client" ? "step" : undefined}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${step === "client"
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-muted text-muted-foreground"
                        }`}
                >
                    1
                </div>
                <div className="h-0.5 flex-1 bg-border-subtle" />
                <div
                    role="group"
                    aria-label="Etapa 2: selecionar treino"
                    aria-current={step === "task" ? "step" : undefined}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${step === "task"
                        ? "bg-primary text-primary-foreground"
                        : "bg-surface-muted text-muted-foreground"
                        }`}
                >
                    2
                </div>
            </div>

            {/* Step 1: Select Client */}
            {step === "client" && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                >
                    <div>
                        <h3 ref={clientStepHeadingRef} tabIndex={-1} className="text-lg font-semibold text-foreground focus-visible:rounded focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">Selecione um aluno</h3>
                    </div>

                    <div className="relative max-w-sm">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            aria-label="Buscar aluno pelo nome"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Buscar aluno..."
                            className="min-h-11 pl-10"
                        />
                    </div>

                    {loadingClients ? (
                        <SkeletonCardGrid cards={4} />
                    ) : clientsError && !hasClientsData ? (
                        <ErrorState
                            title="Não foi possível carregar alunos"
                            description="A lista não está disponível no momento."
                            onRetry={() => void refreshClients()}
                        />
                    ) : filteredClients.length === 0 ? (
                        <EmptyState
                            title={clients.length === 0 ? "Nenhum aluno cadastrado" : "Nenhum resultado para esta busca"}
                            description={clients.length === 0
                                ? "Cadastre alunos na aba Clientes para começar uma conversa."
                                : `Não encontramos alunos com “${search.trim()}”.`}
                            primaryAction={clients.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => setSearch("")}
                                    className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-medium text-primary transition hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                                >
                                    Limpar busca
                                </button>
                            ) : undefined}
                        />
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {filteredClients.map((client) => (
                                <motion.button
                                    key={client.id}
                                    type="button"
                                    onClick={() => handleClientSelect(client.id)}
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    aria-label={`Selecionar ${client.name}${client.email ? `, ${client.email}` : ""}`}
                                    className="flex min-h-14 items-center gap-3 rounded-xl border border-border-subtle bg-surface p-4 text-left transition hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                >
                                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                                        <User className="h-5 w-5 text-primary" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium text-foreground truncate">{client.name}</p>
                                        <p className="text-xs text-muted-foreground truncate">{client.email}</p>
                                    </div>
                                </motion.button>
                            ))}
                        </div>
                    )}
                </motion.div>
            )}

            {/* Step 2: Select Task */}
            {step === "task" && selectedClient && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-4"
                >
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 ref={taskStepHeadingRef} tabIndex={-1} className="text-lg font-semibold text-foreground focus-visible:rounded focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
                                Selecione um treino
                            </h3>
                            <p className="text-sm text-muted-foreground">
                                Escolha o treino de <strong>{selectedClient.name}</strong> para o feedback.
                            </p>
                        </div>
                        <Button type="button" variant="outline" onClick={handleBack} className="min-h-11 focus-visible:ring-2 focus-visible:ring-primary">
                            Voltar
                        </Button>
                    </div>

                    {!isOnline && (
                        <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
                            Sem conexão. Conecte-se à internet para iniciar uma conversa.
                        </p>
                    )}

                    {loadingTasks ? (
                        <SkeletonCardGrid cards={3} />
                    ) : tasksError && !hasTasksData ? (
                        <ErrorState
                            title="Não foi possível carregar treinos"
                            description="Os treinos deste aluno não estão disponíveis no momento."
                            onRetry={() => void refreshTasks()}
                        />
                    ) : tasks.length === 0 ? (
                        <EmptyState
                            title="Nenhum treino encontrado"
                            description="Este aluno ainda não possui treinos cadastrados."
                        />
                    ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                            {tasks.map((task) => (
                                <motion.button
                                    key={task.id}
                                    type="button"
                                    onClick={() => handleTaskSelect(task.id)}
                                    disabled={creating || !isOnline}
                                    whileHover={{ scale: 1.02 }}
                                    whileTap={{ scale: 0.98 }}
                                    aria-label={`Iniciar conversa sobre ${task.title}`}
                                    className="flex min-h-14 items-center gap-3 rounded-xl border border-border-subtle bg-surface p-4 text-left transition hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <div className="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                                        <Dumbbell className="h-5 w-5 text-emerald-500" />
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-medium text-foreground truncate">{task.title}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {(task as { exercises?: { length: number } }).exercises?.length ?? 0} exercícios
                                        </p>
                                    </div>
                                    <MessageSquare className="h-5 w-5 text-muted-foreground" />
                                </motion.button>
                            ))}
                        </div>
                    )}
                </motion.div>
            )}
        </div>
    );
}

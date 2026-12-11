// src/features/tasks/components/ClientTasksTabsController.tsx
"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, ClipboardList, Plus, Pencil } from "lucide-react";
import type { ClientBase as Client } from "@/features/clients/types";
import type { ClientTask } from "@/features/tasks/types";
import { ClientAvatar } from "@/components/ui/ClientAvatar";

// ============================================================================
// Context para compartilhar estado entre componentes
// ============================================================================

type Tab = "clients" | "tasks" | "new-task";

type ClientTasksContextType = {
    selectedClient: Client | null;
    setSelectedClient: (client: Client | null) => void;
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    refreshTrigger: number;
    triggerRefresh: () => void;
    // Suporte a edição de tarefas
    editingTask: ClientTask | null;
    setEditingTask: (task: ClientTask | null) => void;
};

const ClientTasksContext = createContext<ClientTasksContextType | null>(null);

export function useClientTasksContext() {
    const ctx = useContext(ClientTasksContext);
    if (!ctx) {
        throw new Error("useClientTasksContext must be used within ClientTasksTabsController");
    }
    return ctx;
}

// ============================================================================
// Componente Principal
// ============================================================================

type Props = {
    clientsContent: ReactNode;
    tasksContent: ReactNode;
    newTaskContent: ReactNode;
};

export default function ClientTasksTabsController({
    clientsContent,
    tasksContent,
    newTaskContent,
}: Props) {
    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [activeTab, setActiveTab] = useState<Tab>("clients");
    const [refreshTrigger, setRefreshTrigger] = useState(0);
    const [editingTask, setEditingTask] = useState<ClientTask | null>(null);

    const triggerRefresh = useCallback(() => {
        setRefreshTrigger((prev) => prev + 1);
    }, []);

    const handleSelectClient = useCallback((client: Client | null) => {
        if (client?.id !== selectedClient?.id) {
            setEditingTask(null);
        }
        setSelectedClient(client);
        if (client) {
            setActiveTab("tasks");
        }
    }, [selectedClient?.id, setEditingTask]);

    const handleBackToClients = useCallback(() => {
        setSelectedClient(null);
        setEditingTask(null);
        setActiveTab("clients");
    }, [setSelectedClient, setEditingTask]);

    const tabs: { key: Tab; label: string; mobileLabel?: string; icon: ReactNode; disabled?: boolean }[] = [
        {
            key: "clients",
            label: "Alunos",
            icon: <Users className="h-4 w-4" />,
        },
        {
            key: "tasks",
            label: "Tarefas",
            mobileLabel: "Tarefas",
            icon: <ClipboardList className="h-4 w-4" />,
            disabled: !selectedClient,
        },
        {
            key: "new-task",
            label: editingTask ? "Editar Tarefa" : "Nova Tarefa",
            mobileLabel: editingTask ? "Editar" : "Nova",
            icon: editingTask ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />,
            disabled: !selectedClient,
        },
    ];

    return (
        <ClientTasksContext.Provider
            value={{
                selectedClient,
                setSelectedClient: handleSelectClient,
                activeTab,
                setActiveTab,
                refreshTrigger,
                triggerRefresh,
                editingTask,
                setEditingTask,
            }}
        >
            <div className="space-y-4 sm:space-y-6">
                {/* Header com indicador de cliente selecionado */}
                {selectedClient && activeTab !== "clients" && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center gap-3 rounded-xl border border-border-subtle bg-surface-muted/30 p-3"
                    >
                        <div className="flex min-w-0 items-center gap-2 overflow-hidden">
                            <ClientAvatar
                                name={selectedClient.name}
                                avatarUrl={selectedClient.avatarUrl}
                                size="8"
                            />
                            <div className="truncate">
                                <p className="truncate text-sm font-semibold text-foreground">{selectedClient.name}</p>
                                <p className="truncate text-xs text-muted-foreground">
                                    {selectedClient.email || selectedClient.phone || "Sem contato"}
                                </p>
                            </div>
                        </div>
                    </motion.div>
                )}

                {/* Tabs Navigation - Scrollable on mobile */}
                <div role="group" aria-label="Etapas dos treinos por aluno" className="overflow-x-auto pb-2 scrollbar-none">
                    <div className="flex items-center gap-2 border-b border-border-subtle pb-2 min-w-max sm:pb-4 sm:min-w-0">
                        {tabs.map((tab) => {
                            const isActive = activeTab === tab.key;
                            const isDisabled = tab.disabled;

                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => {
                                        if (isDisabled) return;
                                        if (tab.key === "clients") handleBackToClients();
                                        else setActiveTab(tab.key);
                                    }}
                                    disabled={isDisabled}
                                    aria-pressed={isActive}
                                    className={`
                                        inline-flex min-h-11 items-center gap-2 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
                                        ${isActive
                                            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                                            : isDisabled
                                                ? "bg-surface-muted/50 text-muted-foreground/50 cursor-not-allowed hidden sm:inline-flex" // Hide disabled tabs on mobile to save space? Or keep them but make clear they are disabled
                                                : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted hover:border-primary/40"
                                        }
                                        ${isDisabled ? "opacity-50" : "opacity-100"}
                                    `}
                                >
                                    {tab.icon}
                                    <span className="hidden sm:inline">{tab.label}</span>
                                    <span className="sm:hidden">{tab.mobileLabel || tab.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Tab Content */}
                <AnimatePresence mode="wait">
                    <motion.div
                        className="min-w-0"
                        key={activeTab}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                    >
                        {activeTab === "clients" && clientsContent}
                        {activeTab === "tasks" && tasksContent}
                        {activeTab === "new-task" && newTaskContent}
                    </motion.div>
                </AnimatePresence>
            </div>
        </ClientTasksContext.Provider>
    );
}

// src/features/assessments/components/AssessmentsTabsController.tsx
"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, ClipboardPlus, Activity } from "lucide-react";
import type { ClientBase as Client } from "@/features/clients/types";
import { ClientAvatar } from "@/components/ui/ClientAvatar";

// ============================================================================
// Context
// ============================================================================

type Tab = "clients" | "assessments" | "new-assessment";

type AssessmentsContextType = {
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    selectedClient: Client | null;
    setSelectedClient: (client: Client | null) => void;
    refreshTrigger: number;
    triggerRefresh: () => void;
};

const AssessmentsContext = createContext<AssessmentsContextType | null>(null);

export function useAssessmentsContext() {
    const ctx = useContext(AssessmentsContext);
    if (!ctx) {
        throw new Error("useAssessmentsContext must be used within AssessmentsTabsController");
    }
    return ctx;
}

// ============================================================================
// Component
// ============================================================================

type Props = {
    clientsContent: ReactNode;
    assessmentsContent: ReactNode;
    newAssessmentContent: ReactNode;
};

export default function AssessmentsTabsController({
    clientsContent,
    assessmentsContent,
    newAssessmentContent,
}: Props) {
    const [activeTab, setActiveTab] = useState<Tab>("clients");
    const [selectedClient, setSelectedClientState] = useState<Client | null>(null);
    const [refreshTrigger, setRefreshTrigger] = useState(0);

    const triggerRefresh = useCallback(() => {
        setRefreshTrigger((prev) => prev + 1);
    }, []);

    const setSelectedClient = useCallback((client: Client | null) => {
        setSelectedClientState(client);
        if (client) {
            setActiveTab("assessments");
        }
    }, []);

    const handleBackToClients = () => {
        setSelectedClientState(null);
        setActiveTab("clients");
    };

    const tabs: { key: Tab; label: string; mobileLabel?: string; icon: ReactNode; disabled?: boolean }[] = [
        {
            key: "clients",
            label: "Alunos",
            icon: <Users className="h-4 w-4" />,
            disabled: false,
        },
        {
            key: "assessments",
            label: "Avaliações",
            mobileLabel: "Avaliações",
            icon: <Activity className="h-4 w-4" />,
            disabled: !selectedClient,
        },
        {
            key: "new-assessment",
            label: "Nova Avaliação",
            mobileLabel: "Nova",
            icon: <ClipboardPlus className="h-4 w-4" />,
            disabled: !selectedClient,
        },
    ];

    return (
        <AssessmentsContext.Provider
            value={{
                activeTab,
                setActiveTab,
                selectedClient,
                setSelectedClient,
                refreshTrigger,
                triggerRefresh,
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
                <div role="group" aria-label="Etapas das avaliações por aluno" className="overflow-x-auto pb-2 scrollbar-none">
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
                                                ? "bg-surface-muted/50 text-muted-foreground/50 cursor-not-allowed hidden sm:inline-flex"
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
                        {activeTab === "assessments" && assessmentsContent}
                        {activeTab === "new-assessment" && newAssessmentContent}
                    </motion.div>
                </AnimatePresence>
            </div>
        </AssessmentsContext.Provider>
    );
}

// src/features/clients/components/ClientsTabsController.tsx
"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { UserPlus, LayoutGrid } from "lucide-react";

// ============================================================================
// Context
// ============================================================================

type Tab = "all" | "new";

type ClientsContextType = {
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    refreshTrigger: number;
    triggerRefresh: () => void;
    editingClientId: number | null;
    setEditingClientId: (id: number | null) => void;
};

const ClientsContext = createContext<ClientsContextType | null>(null);

export function useClientsContext() {
    const ctx = useContext(ClientsContext);
    if (!ctx) {
        throw new Error("useClientsContext must be used within ClientsTabsController");
    }
    return ctx;
}

// ============================================================================
// Component
// ============================================================================

type Props = {
    allClientsContent: ReactNode;
    newClientContent: ReactNode;
};

export default function ClientsTabsController({
    allClientsContent,
    newClientContent,
}: Props) {
    const [activeTab, setActiveTab] = useState<Tab>("all");
    const [refreshTrigger, setRefreshTrigger] = useState(0);
    const [editingClientId, setEditingClientId] = useState<number | null>(null);

    const triggerRefresh = useCallback(() => {
        setRefreshTrigger((prev) => prev + 1);
    }, []);

    const tabs: { key: Tab; label: string; icon: ReactNode }[] = [
        {
            key: "all",
            label: "Alunos",
            icon: <LayoutGrid className="h-4 w-4" />,
        },
        {
            key: "new",
            label: "Cadastrar aluno",
            icon: <UserPlus className="h-4 w-4" />,
        },
    ];

    return (
        <ClientsContext.Provider
            value={{
                activeTab,
                setActiveTab,
                refreshTrigger,
                triggerRefresh,
                editingClientId,
                setEditingClientId,
            }}
        >
            <div className="space-y-4 sm:space-y-6">
                {/* Tabs Navigation */}
                <div role="group" aria-label="Seções de alunos" className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-2 sm:pb-4">
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.key;

                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key)}
                                aria-pressed={isActive}
                                className={`
                  inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
                  ${isActive
                                        ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                                        : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted hover:border-primary/40"
                                    }
                `}
                            >
                                {tab.icon}
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}

                </div>

                {/* Tab Content */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={activeTab}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                    >
                        {activeTab === "all" && allClientsContent}
                        {activeTab === "new" && newClientContent}
                    </motion.div>
                </AnimatePresence>
            </div>
        </ClientsContext.Provider>
    );
}

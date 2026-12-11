// src/features/exercises/components/ExercisesTabsController.tsx
"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Library, BarChart3, Plus } from "lucide-react";

// ============================================================================
// Context
// ============================================================================

type Tab = "library" | "stats" | "new";

type ExercisesContextType = {
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    triggerRefresh: () => void;
    refreshKey: number;
};

const ExercisesContext = createContext<ExercisesContextType | null>(null);

export function useExercisesContext() {
    const ctx = useContext(ExercisesContext);
    if (!ctx) {
        throw new Error("useExercisesContext must be used within ExercisesTabsController");
    }
    return ctx;
}

// ============================================================================
// Component
// ============================================================================

type Props = {
    libraryContent: ReactNode;
    statsContent: ReactNode;
    newContent: ReactNode;
    // Controlled state (optional)
    activeTab?: Tab;
    onTabChange?: (tab: Tab) => void;
};

export default function ExercisesTabsController({
    libraryContent,
    statsContent,
    newContent,
    activeTab: controlledTab,
    onTabChange,
}: Props) {
    const [internalTab, setInternalTab] = useState<Tab>("library");
    const [refreshKey, setRefreshKey] = useState(0);

    const activeTab = controlledTab ?? internalTab;
    const setActiveTab = (tab: Tab) => {
        if (onTabChange) {
            onTabChange(tab);
        } else {
            setInternalTab(tab);
        }
    };

    const triggerRefresh = () => setRefreshKey((k) => k + 1);

    const tabs: { key: Tab; label: string; icon: ReactNode }[] = [
        {
            key: "library",
            label: "Biblioteca",
            icon: <Library className="h-4 w-4" />,
        },
        {
            key: "stats",
            label: "Estatísticas",
            icon: <BarChart3 className="h-4 w-4" />,
        },
        {
            key: "new",
            label: "Novo Exercício",
            icon: <Plus className="h-4 w-4" />,
        },
    ];

    return (
        <ExercisesContext.Provider
            value={{
                activeTab,
                setActiveTab,
                triggerRefresh,
                refreshKey,
            }}
        >
            <div className="space-y-4 sm:space-y-6">
                {/* Tabs Navigation */}
                <div role="group" aria-label="Seções da biblioteca de exercícios" className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-2 sm:pb-4">
                    {tabs.map((tab) => {
                        const isActive = activeTab === tab.key;

                        return (
                            <button
                                key={tab.key}
                                type="button"
                                onClick={() => setActiveTab(tab.key)}
                                aria-pressed={activeTab === tab.key}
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
                        {activeTab === "library" && libraryContent}
                        {activeTab === "stats" && statsContent}
                        {activeTab === "new" && newContent}
                    </motion.div>
                </AnimatePresence>
            </div>
        </ExercisesContext.Provider>
    );
}

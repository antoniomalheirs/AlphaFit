// src/features/analytics/components/HeatmapTabsController.tsx
"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { LayoutGrid, UserRound, Table2, Users, ArrowLeft } from "lucide-react";
import type { ClientBase as Client } from "@/features/clients/types";
import { ClientAvatar } from "@/components/ui/ClientAvatar";

// ============================================================================
// Context
// ============================================================================

type Tab = "overview" | "body-map" | "stats" | "clients";

type HeatmapContextType = {
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    selectedClient: Client | null;
    setSelectedClient: (client: Client | null) => void;
};

const HeatmapContext = createContext<HeatmapContextType | null>(null);

export function useHeatmapContext() {
    const ctx = useContext(HeatmapContext);
    if (!ctx) {
        throw new Error("useHeatmapContext must be used within HeatmapTabsController");
    }
    return ctx;
}

// ============================================================================
// Component
// ============================================================================

type Props = {
    overviewContent: ReactNode;
    bodyMapContent: ReactNode;
    statsContent: ReactNode;
    rangeSelector: ReactNode;
    clientsContent?: ReactNode;
    clientHeatmapContent?: ReactNode;
    showClientsTab?: boolean;
};

export default function HeatmapTabsController({
    overviewContent,
    bodyMapContent,
    statsContent,
    rangeSelector,
    clientsContent,
    clientHeatmapContent,
    showClientsTab = false,
}: Props) {
    const [activeTab, setActiveTab] = useState<Tab>("overview");
    const [selectedClient, setSelectedClientState] = useState<Client | null>(null);

    const setSelectedClient = useCallback((client: Client | null) => {
        setSelectedClientState(client);
    }, []);

    const handleBackFromClient = () => {
        setSelectedClientState(null);
    };

    // Tabs base
    const baseTabs: { key: Tab; label: string; icon: ReactNode; mobileLabel?: string }[] = [
        {
            key: "overview",
            label: "Visão Geral",
            mobileLabel: "Geral",
            icon: <LayoutGrid className="h-4 w-4" />,
        },
        {
            key: "body-map",
            label: "Mapa Corporal",
            mobileLabel: "Corpo",
            icon: <UserRound className="h-4 w-4" />,
        },
        {
            key: "stats",
            label: "Estatísticas",
            mobileLabel: "Stats",
            icon: <Table2 className="h-4 w-4" />,
        },
    ];

    // Adiciona tab de clientes se habilitado
    const tabs = showClientsTab
        ? [
            ...baseTabs,
            {
                key: "clients" as Tab,
                label: "Por Cliente",
                mobileLabel: "Clientes",
                icon: <Users className="h-4 w-4" />,
            },
        ]
        : baseTabs;

    // Quando está na tab de clientes e um cliente está selecionado
    const isViewingClientHeatmap = activeTab === "clients" && selectedClient !== null;

    return (
        <HeatmapContext.Provider value={{ activeTab, setActiveTab, selectedClient, setSelectedClient }}>
            <div className="space-y-4 sm:space-y-6">
                {/* Tabs Navigation - Mobile-optimized */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 border-b border-border-subtle pb-2 sm:pb-4">
                    {/* Back button when viewing client heatmap */}
                    {isViewingClientHeatmap && (
                        <button
                            type="button"
                            onClick={handleBackFromClient}
                            aria-label="Voltar à lista de alunos"
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary w-fit"
                        >
                            <ArrowLeft className="h-4 w-4" />
                            <span className="hidden sm:inline">Voltar</span>
                        </button>
                    )}

                    {/* Tabs - scrollable on mobile */}
                    <div role="group" aria-label="Seções de relatórios" className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mb-1 scrollbar-none">
                        {tabs.map((tab) => {
                            const isActive = activeTab === tab.key;

                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveTab(tab.key)}
                                    aria-pressed={isActive}
                                    className={`
                                        inline-flex min-h-11 items-center gap-1.5 sm:gap-2 rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
                                        ${isActive
                                            ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                                            : "bg-surface border border-border-subtle text-foreground hover:bg-surface-muted hover:border-primary/40"
                                        }
                                    `}
                                >
                                    {tab.icon}
                                    <span className="hidden sm:inline">{tab.label}</span>
                                    <span className="sm:hidden">{tab.mobileLabel || tab.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Range Selector + Client Badge */}
                    <div className="flex items-center gap-2 sm:ml-auto">
                        {/* Client info badge */}
                        {isViewingClientHeatmap && (
                            <div className="flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-1.5 text-sm">
                                <ClientAvatar
                                    name={selectedClient.name}
                                    avatarUrl={selectedClient.avatarUrl}
                                    size="8"
                                />
                                <span className="font-medium text-primary truncate max-w-[120px] sm:max-w-none">
                                    {selectedClient.name}
                                </span>
                            </div>
                        )}

                        {/* Range selector - hide when viewing clients list */}
                        {activeTab !== "clients" && (
                            <div className="shrink-0">
                                {rangeSelector}
                            </div>
                        )}
                    </div>
                </div>

                {/* Tab Content */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={isViewingClientHeatmap ? `client-${selectedClient.id}` : activeTab}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }}
                        transition={{ duration: 0.2 }}
                    >
                        {activeTab === "overview" && overviewContent}
                        {activeTab === "body-map" && bodyMapContent}
                        {activeTab === "stats" && statsContent}
                        {activeTab === "clients" && !selectedClient && clientsContent}
                        {activeTab === "clients" && selectedClient && clientHeatmapContent}
                    </motion.div>
                </AnimatePresence>
            </div>
        </HeatmapContext.Provider>
    );
}

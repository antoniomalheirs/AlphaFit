// src/features/subscription/components/SubscriptionTabsController.tsx
"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CreditCard, History, HelpCircle } from "lucide-react";

// ============================================================================
// Context
// ============================================================================

type Tab = "plans" | "history" | "faq";

type SubscriptionContextType = {
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    isPro: boolean;
};

const SubscriptionContext = createContext<SubscriptionContextType | null>(null);

export function useSubscriptionContext() {
    const ctx = useContext(SubscriptionContext);
    if (!ctx) {
        throw new Error("useSubscriptionContext must be used within SubscriptionTabsController");
    }
    return ctx;
}

// ============================================================================
// Component
// ============================================================================

type Props = {
    isPro: boolean;
    plansContent: ReactNode;
    historyContent: ReactNode;
    faqContent: ReactNode;
};

export default function SubscriptionTabsController({
    isPro,
    plansContent,
    historyContent,
    faqContent,
}: Props) {
    const [activeTab, setActiveTab] = useState<Tab>("plans");

    const tabs: { key: Tab; label: string; icon: ReactNode }[] = [
        {
            key: "plans",
            label: "Planos",
            icon: <CreditCard className="h-4 w-4" />,
        },
        {
            key: "history",
            label: "Histórico",
            icon: <History className="h-4 w-4" />,
        },
        {
            key: "faq",
            label: "Dúvidas",
            icon: <HelpCircle className="h-4 w-4" />,
        },
    ];

    return (
        <SubscriptionContext.Provider
            value={{
                activeTab,
                setActiveTab,
                isPro,
            }}
        >
            <div className="space-y-4 sm:space-y-6">
                {/* Tabs Navigation */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-3 border-b border-border-subtle pb-2 sm:pb-4">
                    <div role="group" aria-label="Seções da assinatura" className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 -mb-1 scrollbar-none">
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
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex w-full items-center justify-between gap-2 sm:ml-auto sm:w-auto">
                        {isPro && (
                            <form action="/api/portal_session" method="POST">
                                <button
                                    type="submit"
                                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface px-3 text-xs font-semibold text-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                                >
                                    <CreditCard className="h-4 w-4" />
                                    Gerenciar assinatura
                                </button>
                            </form>
                        )}
                        {activeTab !== "plans" && (
                            <div className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${isPro
                                ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/30"
                                : "bg-surface-muted text-muted-foreground border border-border-subtle"
                                }`}>
                                {isPro ? "PRO Ativo" : "Plano Gratuito"}
                            </div>
                        )}
                    </div>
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
                        {activeTab === "plans" && plansContent}
                        {activeTab === "history" && historyContent}
                        {activeTab === "faq" && faqContent}
                    </motion.div>
                </AnimatePresence>
            </div>
        </SubscriptionContext.Provider>
    );
}

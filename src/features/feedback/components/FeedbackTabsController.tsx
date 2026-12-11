// src/features/feedback/components/FeedbackTabsController.tsx
"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { MessageSquare, Inbox, Plus } from "lucide-react";
import type { FeedbackThread } from "@/features/feedback/api";
import type { Role } from "@/features/auth/roles";

// ============================================================================
// Context
// ============================================================================

type Tab = "inbox" | "chat" | "new";

type FeedbackContextType = {
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
    selectedThread: FeedbackThread | null;
    setSelectedThread: (thread: FeedbackThread | null) => void;
    triggerRefresh: () => void;
    refreshKey: number;
    userRole: Role;
};

const FeedbackContext = createContext<FeedbackContextType | null>(null);

export function useFeedbackContext() {
    const ctx = useContext(FeedbackContext);
    if (!ctx) {
        throw new Error("useFeedbackContext must be used within FeedbackTabsController");
    }
    return ctx;
}

// ============================================================================
// Component
// ============================================================================

type Props = {
    inboxContent: ReactNode;
    chatContent: ReactNode;
    newContent: ReactNode;
    initialThread?: FeedbackThread | null;
    role?: Role;
};

export default function FeedbackTabsController({
    inboxContent,
    chatContent,
    newContent,
    initialThread = null,
    role = "PROVIDER",
}: Props) {
    const [activeTab, setActiveTab] = useState<Tab>(initialThread ? "chat" : "inbox");
    const [selectedThread, setSelectedThread] = useState<FeedbackThread | null>(initialThread);
    const [refreshKey, setRefreshKey] = useState(0);

    const triggerRefresh = () => setRefreshKey((k) => k + 1);

    const handleThreadSelect = (thread: FeedbackThread) => {
        setSelectedThread(thread);
        setActiveTab("chat");
    };

    const handleBack = () => {
        setSelectedThread(null);
        setActiveTab("inbox");
    };

    // Label personalizado baseado no role
    const newTabLabel = role === "CLIENT" ? "Nova conversa" : "Novo feedback";

    const tabs: { key: Tab; label: string; icon: ReactNode; showAlways: boolean }[] = [
        {
            key: "inbox",
            label: "Conversas",
            icon: <Inbox className="h-4 w-4" />,
            showAlways: true,
        },
        {
            key: "chat",
            label: selectedThread ? "Chat Ativo" : "Chat",
            icon: <MessageSquare className="h-4 w-4" />,
            showAlways: false,
        },
        {
            key: "new",
            label: newTabLabel,
            icon: <Plus className="h-4 w-4" />,
            showAlways: true,
        },
    ];

    return (
        <FeedbackContext.Provider
            value={{
                activeTab,
                setActiveTab,
                selectedThread,
                setSelectedThread: (thread) => {
                    if (thread) {
                        handleThreadSelect(thread);
                    } else {
                        setSelectedThread(null);
                    }
                },
                triggerRefresh,
                refreshKey,
                userRole: role,
            }}
        >
            <div className="space-y-4 sm:space-y-6">
                {/* Tabs Navigation */}
                <div role="group" aria-label="Seções de conversa" className="flex flex-wrap items-center gap-2 border-b border-border-subtle pb-2 sm:pb-4">
                    {tabs
                        .filter((tab) => tab.showAlways || (tab.key === "chat" && selectedThread))
                        .map((tab) => {
                            const isActive = activeTab === tab.key;

                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => {
                                        if (tab.key === "inbox") handleBack();
                                        else setActiveTab(tab.key);
                                    }}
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
                        {activeTab === "inbox" && inboxContent}
                        {activeTab === "chat" && chatContent}
                        {activeTab === "new" && newContent}
                    </motion.div>
                </AnimatePresence>
            </div>
        </FeedbackContext.Provider>
    );
}

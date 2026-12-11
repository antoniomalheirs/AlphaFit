// src/features/profile/components/ProfileTabsController.tsx
"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, type ReactNode } from "react";
import { User, Shield, Bell, Monitor } from "lucide-react";

type Props = {
    profileContent: ReactNode;
    securityContent: ReactNode;
    preferencesContent: ReactNode;
    sessionsContent: ReactNode;
};

type TabItem = {
    id: string;
    label: string;
    mobileLabel?: string;
    icon: typeof User;
};

const TABS: TabItem[] = [
    { id: "profile", label: "Perfil", icon: User },
    { id: "security", label: "Segurança", mobileLabel: "Seg.", icon: Shield },
    { id: "sessions", label: "Sessões", icon: Monitor },
    { id: "preferences", label: "Notificações", mobileLabel: "Alertas", icon: Bell },
];

export default function ProfileTabsController({
    profileContent,
    securityContent,
    preferencesContent,
    sessionsContent,
}: Props) {
    const [activeTab, setActiveTab] = useState<string>("profile");

    const getContent = () => {
        switch (activeTab) {
            case "profile":
                return profileContent;
            case "security":
                return securityContent;
            case "preferences":
                return preferencesContent;
            case "sessions":
                return sessionsContent;
            default:
                return profileContent;
        }
    };

    return (
        <div className="space-y-4 sm:space-y-6">
            {/* Tab Bar */}
            <div role="group" aria-label="Seções do perfil" className="flex items-center gap-1 p-1 rounded-lg sm:rounded-xl border border-border-subtle bg-surface-muted/30">
                {TABS.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;

                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            aria-pressed={isActive}
                            aria-label={tab.label}
                            className={`relative flex min-h-11 flex-1 items-center justify-center gap-1.5 sm:gap-2 py-2 sm:py-2.5 px-2 sm:px-4 rounded-md sm:rounded-lg text-xs sm:text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${isActive
                                ? "text-primary-foreground"
                                : "text-muted-foreground active:text-foreground"
                                }`}
                        >
                            {isActive && (
                                <motion.div
                                    layoutId="profile-active-tab"
                                    className="absolute inset-0 rounded-md sm:rounded-lg bg-primary"
                                    transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                                />
                            )}
                            <span className="relative z-10 flex items-center gap-1.5 sm:gap-2">
                                <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                <span className="hidden sm:inline">{tab.label}</span>
                                <span className="sm:hidden">{tab.mobileLabel || tab.label}</span>
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Tab Content */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                >
                    {getContent()}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}


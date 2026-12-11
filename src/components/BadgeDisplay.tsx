// src/components/BadgeDisplay.tsx
// Component for displaying earned and locked badges

"use client";

import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { BadgeType } from "@/generated/prisma/client";
import { BADGE_INFO } from "@/lib/badgeInfo";
import { Lock } from "lucide-react";
import { useState } from "react";

type BadgeStatus = {
    type: BadgeType;
    info: { name: string; description: string; icon: string };
    earned: boolean;
    earnedAt: Date | null;
};

type BadgeDisplayProps = {
    badges: BadgeStatus[];
    showLocked?: boolean;
    size?: "sm" | "md" | "lg";
    className?: string;
};

export function BadgeDisplay({
    badges,
    showLocked = true,
    size = "md",
    className,
}: BadgeDisplayProps) {
    const [selectedBadge, setSelectedBadge] = useState<BadgeStatus | null>(null);

    const sizeClasses = {
        sm: "h-10 w-10 text-lg",
        md: "h-12 w-12 text-xl",
        lg: "h-16 w-16 text-2xl",
    };

    const filteredBadges = showLocked
        ? badges
        : badges.filter((b) => b.earned);

    // Stagger animation variants
    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: {
                staggerChildren: 0.08,
                delayChildren: 0.1,
            },
        },
    };

    const badgeVariants = {
        hidden: {
            scale: 0,
            opacity: 0,
            y: 20,
        },
        visible: {
            scale: 1,
            opacity: 1,
            y: 0,
            transition: {
                type: "spring" as const,
                stiffness: 400,
                damping: 15,
            },
        },
    };

    return (
        <div className={cn("space-y-3", className)}>
            <motion.div
                className="flex flex-wrap gap-2"
                variants={containerVariants}
                initial="hidden"
                animate="visible"
            >
                {filteredBadges.map((badge) => (
                    <motion.button
                        key={badge.type}
                        className={cn(
                            "relative flex items-center justify-center rounded-xl border transition-all",
                            sizeClasses[size],
                            badge.earned
                                ? "bg-primary/10 border-primary/20 hover:border-primary/40 cursor-pointer"
                                : "bg-surface-muted border-border-subtle opacity-50 cursor-default"
                        )}
                        onClick={() => badge.earned && setSelectedBadge(badge)}
                        variants={badgeVariants}
                        whileHover={badge.earned ? { scale: 1.15, rotate: [0, -5, 5, 0] } : {}}
                        whileTap={badge.earned ? { scale: 0.9 } : {}}
                    >
                        {badge.earned ? (
                            <motion.span
                                role="img"
                                aria-label={badge.info.name}
                                initial={{ rotate: 0 }}
                                animate={{ rotate: [0, -10, 10, -5, 5, 0] }}
                                transition={{ duration: 0.5, delay: 0.5 }}
                            >
                                {badge.info.icon}
                            </motion.span>
                        ) : (
                            <Lock className="h-4 w-4 text-muted-foreground" />
                        )}
                    </motion.button>
                ))}
            </motion.div>

            {/* Badge detail modal with bounce */}
            <AnimatePresence>
                {selectedBadge && (
                    <motion.div
                        className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setSelectedBadge(null)}
                    >
                        <motion.div
                            className="bg-surface border border-border-subtle rounded-2xl p-6 max-w-xs w-full mx-4 text-center shadow-xl"
                            initial={{ scale: 0.5, opacity: 0, y: 50 }}
                            animate={{
                                scale: 1,
                                opacity: 1,
                                y: 0,
                                transition: {
                                    type: "spring",
                                    stiffness: 400,
                                    damping: 20,
                                }
                            }}
                            exit={{ scale: 0.5, opacity: 0, y: 50 }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <motion.div
                                className="text-6xl mb-4"
                                animate={{
                                    scale: [1, 1.3, 1],
                                    rotate: [0, -15, 15, -10, 10, 0],
                                }}
                                transition={{ duration: 0.6 }}
                            >
                                {selectedBadge.info.icon}
                            </motion.div>
                            <motion.h3
                                className="text-lg font-bold text-foreground mb-2"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                            >
                                {selectedBadge.info.name}
                            </motion.h3>
                            <motion.p
                                className="text-sm text-muted-foreground mb-4"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 }}
                            >
                                {selectedBadge.info.description}
                            </motion.p>
                            {selectedBadge.earnedAt && (
                                <motion.p
                                    className="text-xs text-muted-foreground"
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: 0.4 }}
                                >
                                    Conquistado em{" "}
                                    {new Date(selectedBadge.earnedAt).toLocaleDateString("pt-BR")}
                                </motion.p>
                            )}
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// Single badge for inline display
export function BadgeIcon({
    type,
    size = "sm",
    className,
}: {
    type: BadgeType;
    size?: "sm" | "md" | "lg";
    className?: string;
}) {
    const info = BADGE_INFO[type];
    const sizeClasses = {
        sm: "h-6 w-6 text-sm",
        md: "h-8 w-8 text-base",
        lg: "h-10 w-10 text-lg",
    };

    return (
        <motion.div
            className={cn(
                "flex items-center justify-center rounded-lg bg-primary/10 border border-primary/20",
                sizeClasses[size],
                className
            )}
            whileHover={{ scale: 1.1 }}
            title={info.name}
        >
            <span role="img" aria-label={info.name}>
                {info.icon}
            </span>
        </motion.div>
    );
}

// Recent badges earned notification
export function NewBadgeNotification({
    badge,
    onClose,
}: {
    badge: { type: BadgeType; info: { name: string; description: string; icon: string } };
    onClose: () => void;
}) {
    return (
        <motion.div
            className="fixed top-4 right-4 z-50 bg-surface border border-primary/30 rounded-2xl p-4 shadow-xl max-w-xs"
            initial={{ x: 100, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 100, opacity: 0 }}
        >
            <div className="flex items-center gap-3">
                <motion.div
                    className="text-4xl"
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 0.5, repeat: 2 }}
                >
                    {badge.info.icon}
                </motion.div>
                <div className="flex-1">
                    <p className="text-xs font-semibold text-primary uppercase tracking-wide">
                        Nova Conquista!
                    </p>
                    <p className="font-bold text-foreground">{badge.info.name}</p>
                    <p className="text-xs text-muted-foreground">
                        {badge.info.description}
                    </p>
                </div>
            </div>
            <button
                onClick={onClose}
                className="absolute top-2 right-2 text-muted-foreground hover:text-foreground"
            >
                ×
            </button>
        </motion.div>
    );
}

export default BadgeDisplay;

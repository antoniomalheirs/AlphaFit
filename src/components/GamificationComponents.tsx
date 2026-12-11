// src/components/GamificationComponents.tsx
// Gamification UI components: LevelBadge, XPProgressBar, LevelUpModal, XPToast
"use client";

import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect } from "react";
import { Sparkles, Star, Zap, ChevronUp, Snowflake } from "lucide-react";

type LevelBadgeProps = {
    level: number;
    size?: "sm" | "md" | "lg";
    color?: string;
    showGlow?: boolean;
    className?: string;
};

export function LevelBadge({
    level,
    size = "md",
    color = "#6b7280",
    showGlow = true,
    className
}: LevelBadgeProps) {

    const sizeClasses = {
        sm: "w-8 h-8 text-xs",
        md: "w-12 h-12 text-lg",
        lg: "w-16 h-16 text-2xl",
    };

    return (
        <motion.div
            className={cn(
                "relative flex items-center justify-center font-bold text-white drop-shadow-md",
                sizeClasses[size],
                className
            )}
            whileHover={{ scale: 1.1, rotate: [0, -5, 5, 0] }}
            transition={{ type: "spring", stiffness: 400, damping: 10 }}
        >
            {/* Glow Effect */}
            {showGlow && (
                <motion.div
                    className="absolute inset-0 rounded-full blur-md opacity-60"
                    style={{ backgroundColor: color }}
                    animate={{
                        scale: [1, 1.2, 1],
                        opacity: [0.4, 0.7, 0.4],
                    }}
                    transition={{
                        duration: 2,
                        repeat: Infinity,
                        ease: "easeInOut",
                    }}
                />
            )}

            {/* Hexagon Shape SVG */}
            <svg
                viewBox="0 0 100 100"
                className="absolute inset-0 w-full h-full drop-shadow-sm"
                style={{ color }}
            >
                <path
                    d="M50 0 L93.3 25 L93.3 75 L50 100 L6.7 75 L6.7 25 Z"
                    fill="currentColor"
                />
                <path
                    d="M50 5 L88 27 L88 73 L50 95 L12 73 L12 27 Z"
                    fill="white"
                    opacity="0.2"
                />
            </svg>

            {/* Level Number */}
            <span className="relative z-10">{level}</span>
        </motion.div>
    );
}

// Compact version for header display
export function LevelBadgeCompact({
    level,
    color = "#6b7280",
    className,
}: {
    level: number;
    color?: string;
    className?: string;
}) {
    return (
        <motion.div
            className={cn(
                "flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold",
                className
            )}
            style={{
                backgroundColor: `${color}20`,
                color: color,
                border: `1px solid ${color}40`,
            }}
            whileHover={{ scale: 1.05 }}
        >
            <Star className="h-3 w-3" style={{ fill: color }} />
            <span>Lv.{level}</span>
        </motion.div>
    );
}

// XP Progress Bar
type XPProgressBarProps = {
    currentXP: number;
    nextLevelXP: number;
    currentLevelXP: number;
    progressPercent: number;
    level: number;
    color?: string;
    className?: string;
};

export function XPProgressBar({
    currentXP,
    nextLevelXP,
    currentLevelXP,
    progressPercent,
    level,
    color = "#6b7280",
    className,
}: XPProgressBarProps) {
    return (
        <div className={cn("w-full space-y-1", className)}>
            <div className="flex justify-between text-xs font-medium text-muted-foreground px-1">
                <span>Nível {level}</span>
                <span>
                    {currentXP - currentLevelXP} / {nextLevelXP - currentLevelXP} XP
                </span>
            </div>
            <div
                className="h-2 w-full rounded-full bg-surface-muted overflow-hidden"
                role="progressbar"
                aria-label={`Progresso de XP para o nível ${level + 1}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.max(0, Math.min(100, progressPercent))}
                aria-valuetext={`${Math.max(0, currentXP - currentLevelXP)} de ${Math.max(0, nextLevelXP - currentLevelXP)} XP`}
            >
                <motion.div
                    className="h-full rounded-full"
                    style={{ backgroundColor: color }}
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                />
            </div>
        </div>
    );
}

// Level Up Celebration Modal
type LevelUpModalProps = {
    isOpen: boolean;
    onClose: () => void;
    newLevel: number;
    levelTitle: string;
    levelColor: string;
};

export function LevelUpModal({
    isOpen,
    onClose,
    newLevel,
    levelTitle,
    levelColor,
}: LevelUpModalProps) {
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(onClose, 5000);
            return () => clearTimeout(timer);
        }
    }, [isOpen, onClose]);

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                >
                    <motion.div
                        className="relative bg-surface border border-border-subtle rounded-3xl p-8 max-w-sm w-full mx-4 text-center shadow-2xl overflow-hidden"
                        initial={{ scale: 0.5, opacity: 0, y: 50 }}
                        animate={{
                            scale: 1,
                            opacity: 1,
                            y: 0,
                        }}
                        exit={{ scale: 0.5, opacity: 0, y: 50 }}
                        transition={{ type: "spring", stiffness: 300, damping: 20 }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Background glow */}
                        <div
                            className="absolute inset-0 opacity-20 blur-3xl"
                            style={{ backgroundColor: levelColor }}
                        />

                        {/* Sparkles animation */}
                        <motion.div
                            className="absolute top-4 left-4"
                            animate={{ rotate: 360 }}
                            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        >
                            <Sparkles className="h-6 w-6" style={{ color: levelColor }} />
                        </motion.div>
                        <motion.div
                            className="absolute top-4 right-4"
                            animate={{ rotate: -360 }}
                            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                        >
                            <Sparkles className="h-6 w-6" style={{ color: levelColor }} />
                        </motion.div>

                        {/* Content */}
                        <div className="relative z-10">
                            <motion.div
                                className="flex items-center justify-center gap-2 mb-4"
                                initial={{ y: -20, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                transition={{ delay: 0.2 }}
                            >
                                <ChevronUp className="h-6 w-6" style={{ color: levelColor }} />
                                <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                                    Level Up!
                                </span>
                                <ChevronUp className="h-6 w-6" style={{ color: levelColor }} />
                            </motion.div>

                            <motion.div
                                className="mb-4"
                                initial={{ scale: 0 }}
                                animate={{ scale: 1, rotate: [0, -10, 10, -5, 5, 0] }}
                                transition={{ delay: 0.3, type: "spring", stiffness: 200 }}
                            >
                                <LevelBadge level={newLevel} size="lg" color={levelColor} />
                            </motion.div>

                            <motion.h2
                                className="text-3xl font-bold mb-2"
                                style={{ color: levelColor }}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.4 }}
                            >
                                {levelTitle}
                            </motion.h2>

                            <motion.p
                                className="text-sm text-muted-foreground"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                transition={{ delay: 0.5 }}
                            >
                                Parabéns! Você alcançou um novo nível! 🎉
                            </motion.p>

                            <motion.button
                                className="mt-6 px-6 py-2 rounded-full font-medium text-white transition-all hover:brightness-110"
                                style={{ backgroundColor: levelColor }}
                                onClick={onClose}
                                whileHover={{ scale: 1.05 }}
                                whileTap={{ scale: 0.95 }}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.6 }}
                            >
                                Continuar
                            </motion.button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

// XP Toast Notification
type XPToastProps = {
    xpAmount: number;
    isVisible: boolean;
    onHide: () => void;
};

export function XPToast({ xpAmount, isVisible, onHide }: XPToastProps) {
    useEffect(() => {
        if (isVisible) {
            const timer = setTimeout(onHide, 2500);
            return () => clearTimeout(timer);
        }
    }, [isVisible, onHide]);

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    className="fixed top-20 right-4 z-50 flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-amber-500 to-yellow-500 text-white font-bold shadow-lg"
                    initial={{ x: 100, opacity: 0, scale: 0.8 }}
                    animate={{ x: 0, opacity: 1, scale: 1 }}
                    exit={{ x: 100, opacity: 0, scale: 0.8 }}
                    transition={{ type: "spring", stiffness: 400, damping: 20 }}
                >
                    <Zap className="h-5 w-5 fill-current" />
                    <span>+{xpAmount} XP</span>
                    <motion.div
                        className="absolute inset-0 rounded-full bg-white"
                        initial={{ opacity: 0.3 }}
                        animate={{ opacity: 0 }}
                        transition={{ duration: 0.5 }}
                    />
                </motion.div>
            )}
        </AnimatePresence>
    );
}

// Streak Freeze Indicator
type StreakFreezeIndicatorProps = {
    freezesAvailable: number;
    showLabel?: boolean;
    size?: "sm" | "md" | "lg";
    className?: string;
};

export function StreakFreezeIndicator({
    freezesAvailable,
    showLabel = true,
    size = "md",
    className,
}: StreakFreezeIndicatorProps) {
    const sizeClasses = {
        sm: "h-4 w-4",
        md: "h-5 w-5",
        lg: "h-6 w-6",
    };

    const textClasses = {
        sm: "text-xs",
        md: "text-sm",
        lg: "text-base",
    };

    if (freezesAvailable <= 0) return null;

    return (
        <motion.div
            className={cn(
                "flex items-center gap-1.5 px-2 py-1 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30",
                className
            )}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            whileHover={{ scale: 1.05 }}
        >
            <Snowflake className={sizeClasses[size]} />
            <span className={cn("font-semibold", textClasses[size])}>
                {freezesAvailable}
            </span>
            {showLabel && (
                <span className={cn("text-cyan-300/80", textClasses[size])}>
                    {freezesAvailable === 1 ? "freeze" : "freezes"}
                </span>
            )}
        </motion.div>
    );
}

// Compact Streak Freeze Badge for inline display
export function StreakFreezeBadge({
    count,
    className,
}: {
    count: number;
    className?: string;
}) {
    if (count <= 0) return null;

    return (
        <span
            className={cn(
                "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs font-medium bg-cyan-500/20 text-cyan-400",
                className
            )}
        >
            <Snowflake className="h-3 w-3" />
            {count}
        </span>
    );
}

// Streak Freeze Awarded Toast
type StreakFreezeToastProps = {
    freezesAwarded: number;
    isVisible: boolean;
    onHide: () => void;
};

export function StreakFreezeToast({ freezesAwarded, isVisible, onHide }: StreakFreezeToastProps) {
    useEffect(() => {
        if (isVisible) {
            const timer = setTimeout(onHide, 3000);
            return () => clearTimeout(timer);
        }
    }, [isVisible, onHide]);

    return (
        <AnimatePresence>
            {isVisible && (
                <motion.div
                    className="fixed top-32 right-4 z-50 flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold shadow-lg"
                    initial={{ x: 100, opacity: 0, scale: 0.8 }}
                    animate={{ x: 0, opacity: 1, scale: 1 }}
                    exit={{ x: 100, opacity: 0, scale: 0.8 }}
                    transition={{ type: "spring", stiffness: 400, damping: 20 }}
                >
                    <Snowflake className="h-5 w-5" />
                    <span>+{freezesAwarded} Streak {freezesAwarded === 1 ? "Freeze" : "Freezes"}! 🧊</span>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

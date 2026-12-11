// src/components/StreakBadge.tsx
// Visual component showing current streak with animated flame

"use client";

import { motion } from "framer-motion";
import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";

type StreakBadgeProps = {
    streak: number;
    size?: "sm" | "md" | "lg";
    showLabel?: boolean;
    className?: string;
};

export function StreakBadge({
    streak,
    size = "md",
    showLabel = true,
    className,
}: StreakBadgeProps) {
    if (streak <= 0) return null;

    const sizeClasses = {
        sm: "text-xs gap-1",
        md: "text-sm gap-1.5",
        lg: "text-base gap-2",
    };

    const iconSizes = {
        sm: "h-3.5 w-3.5",
        md: "h-4 w-4",
        lg: "h-5 w-5",
    };

    // Color intensity based on streak
    const getFlameColor = () => {
        if (streak >= 100) return "text-yellow-400";
        if (streak >= 30) return "text-orange-400";
        if (streak >= 7) return "text-orange-500";
        return "text-orange-600";
    };

    const getBgColor = () => {
        if (streak >= 100) return "bg-yellow-500/10 border-yellow-500/20";
        if (streak >= 30) return "bg-orange-500/10 border-orange-500/20";
        if (streak >= 7) return "bg-orange-500/10 border-orange-500/20";
        return "bg-orange-500/5 border-orange-500/10";
    };

    return (
        <motion.div
            className={cn(
                "inline-flex items-center rounded-full border px-2.5 py-1 font-medium",
                sizeClasses[size],
                getBgColor(),
                className
            )}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 200 }}
        >
            <motion.div
                animate={{
                    scale: [1, 1.2, 1],
                    rotate: [0, -5, 5, -5, 0],
                }}
                transition={{
                    duration: 0.5,
                    repeat: Infinity,
                    repeatDelay: 2,
                }}
            >
                <Flame className={cn(iconSizes[size], getFlameColor())} />
            </motion.div>
            <span className={cn("font-semibold", getFlameColor())}>{streak}</span>
            {showLabel && (
                <span className="text-muted-foreground">
                    {streak === 1 ? "dia" : "dias"}
                </span>
            )}
        </motion.div>
    );
}

// Compact version for headers/navbars
export function StreakBadgeCompact({
    streak,
    className,
}: {
    streak: number;
    className?: string;
}) {
    if (streak <= 0) return null;

    return (
        <motion.div
            className={cn(
                "inline-flex items-center gap-0.5 text-orange-500 font-semibold text-xs",
                className
            )}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300 }}
        >
            <motion.div
                animate={{ scale: [1, 1.15, 1] }}
                transition={{ duration: 0.4, repeat: Infinity, repeatDelay: 3 }}
            >
                <Flame className="h-3.5 w-3.5" />
            </motion.div>
            <span>{streak}</span>
        </motion.div>
    );
}

export default StreakBadge;

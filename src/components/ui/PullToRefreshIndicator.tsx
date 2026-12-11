// src/components/ui/PullToRefreshIndicator.tsx
"use client";

import { RefreshCw } from "lucide-react";
import { motion } from "framer-motion";

type Props = {
    /** Current pull distance (from usePullToRefresh) */
    pullDistance: number;
    /** Threshold in pixels to trigger refresh */
    threshold?: number;
    /** Whether refresh is in progress */
    isRefreshing: boolean;
};

/**
 * Visual indicator for pull-to-refresh gesture.
 * Shows spinner that rotates as user pulls down.
 */
export function PullToRefreshIndicator({
    pullDistance,
    threshold = 80,
    isRefreshing,
}: Props) {
    const progress = Math.min(pullDistance / threshold, 1);
    const rotation = progress * 180;
    const opacity = progress;
    const scale = 0.5 + progress * 0.5;

    if (pullDistance <= 0 && !isRefreshing) return null;

    return (
        <motion.div
            className="fixed top-0 left-0 right-0 flex justify-center pt-4 z-50 pointer-events-none"
            initial={{ opacity: 0, y: -20 }}
            animate={{
                opacity: isRefreshing ? 1 : opacity,
                y: isRefreshing ? 0 : pullDistance - 40,
            }}
            exit={{ opacity: 0, y: -20 }}
        >
            <div
                className={`
          h-10 w-10 rounded-full bg-surface border border-border-subtle shadow-lg
          flex items-center justify-center
          ${isRefreshing ? "animate-pulse" : ""}
        `}
            >
                <RefreshCw
                    className={`h-5 w-5 text-primary ${isRefreshing ? "animate-spin" : ""}`}
                    style={
                        !isRefreshing
                            ? {
                                transform: `rotate(${rotation}deg) scale(${scale})`,
                                transition: "transform 0.1s ease-out",
                            }
                            : undefined
                    }
                />
            </div>
        </motion.div>
    );
}

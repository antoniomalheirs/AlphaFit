// src/hooks/usePullToRefresh.ts
"use client";

import { useState, useCallback, useRef, type TouchEvent } from "react";

type UsePullToRefreshOptions = {
    /** Callback to execute on refresh */
    onRefresh: () => Promise<void>;
    /** Threshold in pixels to trigger refresh (default: 80) */
    threshold?: number;
    /** Disable pull-to-refresh (e.g., when modal is open) */
    disabled?: boolean;
};

type UsePullToRefreshReturn = {
    /** Current pull distance in pixels */
    pullDistance: number;
    /** Whether refresh is in progress */
    isRefreshing: boolean;
    /** Whether user is currently pulling */
    isPulling: boolean;
    /** Touch handlers to attach to container */
    handlers: {
        onTouchStart: (e: TouchEvent) => void;
        onTouchMove: (e: TouchEvent) => void;
        onTouchEnd: () => void;
    };
};

export function usePullToRefresh({
    onRefresh,
    threshold = 80,
    disabled = false,
}: UsePullToRefreshOptions): UsePullToRefreshReturn {
    const [pullDistance, setPullDistance] = useState(0);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isPulling, setIsPulling] = useState(false);

    const startY = useRef(0);
    const canPull = useRef(false);

    const onTouchStart = useCallback((e: TouchEvent) => {
        if (disabled || isRefreshing) return;

        // Only allow pull when at top of scroll
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        canPull.current = scrollTop <= 0;

        if (canPull.current) {
            startY.current = e.touches[0].clientY;
            setIsPulling(true);
        }
    }, [disabled, isRefreshing]);

    const onTouchMove = useCallback((e: TouchEvent) => {
        if (!canPull.current || disabled || isRefreshing) return;

        const currentY = e.touches[0].clientY;
        const diff = currentY - startY.current;

        // Only track downward pulls with resistance
        if (diff > 0) {
            // Apply resistance - diminishing returns as you pull further
            const resistance = 0.5;
            const distance = Math.min(diff * resistance, threshold * 1.5);
            setPullDistance(distance);
        }
    }, [disabled, isRefreshing, threshold]);

    const onTouchEnd = useCallback(async () => {
        if (!canPull.current || disabled) {
            setIsPulling(false);
            setPullDistance(0);
            return;
        }

        if (pullDistance >= threshold && !isRefreshing) {
            setIsRefreshing(true);
            setPullDistance(threshold); // Lock at threshold during refresh

            try {
                await onRefresh();
            } finally {
                setIsRefreshing(false);
                setPullDistance(0);
            }
        } else {
            setPullDistance(0);
        }

        setIsPulling(false);
        canPull.current = false;
    }, [disabled, pullDistance, threshold, isRefreshing, onRefresh]);

    return {
        pullDistance,
        isRefreshing,
        isPulling,
        handlers: {
            onTouchStart,
            onTouchMove,
            onTouchEnd,
        },
    };
}

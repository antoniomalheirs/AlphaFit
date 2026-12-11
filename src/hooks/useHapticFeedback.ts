// src/hooks/useHapticFeedback.ts
"use client";

import { useCallback } from "react";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

type HapticType = "light" | "medium" | "heavy" | "success" | "warning" | "error";

/**
 * Cross-platform haptic feedback hook.
 * Uses Capacitor Haptics for native iOS/Android or falls back to Web Vibration API.
 */
export function useHapticFeedback() {
    const triggerHaptic = useCallback(async (type: HapticType = "light") => {
        if (typeof window === "undefined") return;

        try {
            // Try Capacitor Haptics first (native iOS/Android)
            switch (type) {
                case "light":
                    await Haptics.impact({ style: ImpactStyle.Light });
                    break;
                case "medium":
                    await Haptics.impact({ style: ImpactStyle.Medium });
                    break;
                case "heavy":
                    await Haptics.impact({ style: ImpactStyle.Heavy });
                    break;
                case "success":
                    await Haptics.notification({ type: NotificationType.Success });
                    break;
                case "warning":
                    await Haptics.notification({ type: NotificationType.Warning });
                    break;
                case "error":
                    await Haptics.notification({ type: NotificationType.Error });
                    break;
            }
        } catch {
            // Fallback to Web Vibration API (Android browsers)
            if (navigator.vibrate) {
                const patterns: Record<HapticType, number | number[]> = {
                    light: 10,
                    medium: 25,
                    heavy: 50,
                    success: [10, 50, 10],
                    warning: [50, 30, 50],
                    error: [100, 50, 100],
                };
                navigator.vibrate(patterns[type]);
            }
        }
    }, []);

    // Convenience methods
    const lightTap = useCallback(() => triggerHaptic("light"), [triggerHaptic]);
    const mediumTap = useCallback(() => triggerHaptic("medium"), [triggerHaptic]);
    const heavyTap = useCallback(() => triggerHaptic("heavy"), [triggerHaptic]);
    const success = useCallback(() => triggerHaptic("success"), [triggerHaptic]);
    const warning = useCallback(() => triggerHaptic("warning"), [triggerHaptic]);
    const error = useCallback(() => triggerHaptic("error"), [triggerHaptic]);

    return {
        triggerHaptic,
        lightTap,
        mediumTap,
        heavyTap,
        success,
        warning,
        error,
    };
}

/**
 * Simple function for quick haptic feedback without hook.
 * Can be called anywhere, even outside React components.
 */
export async function haptic(type: HapticType = "light") {
    if (typeof window === "undefined") return;

    try {
        switch (type) {
            case "light":
                await Haptics.impact({ style: ImpactStyle.Light });
                break;
            case "medium":
                await Haptics.impact({ style: ImpactStyle.Medium });
                break;
            case "heavy":
                await Haptics.impact({ style: ImpactStyle.Heavy });
                break;
            case "success":
                await Haptics.notification({ type: NotificationType.Success });
                break;
            case "warning":
                await Haptics.notification({ type: NotificationType.Warning });
                break;
            case "error":
                await Haptics.notification({ type: NotificationType.Error });
                break;
        }
    } catch {
        // Fallback to Web Vibration API
        if (navigator.vibrate) {
            const patterns: Record<HapticType, number | number[]> = {
                light: 10,
                medium: 25,
                heavy: 50,
                success: [10, 50, 10],
                warning: [50, 30, 50],
                error: [100, 50, 100],
            };
            navigator.vibrate(patterns[type]);
        }
    }
}

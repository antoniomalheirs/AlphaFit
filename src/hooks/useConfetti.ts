// src/hooks/useConfetti.ts
// Hook for triggering confetti animations on achievements
"use client";

import confetti from "canvas-confetti";
import { useCallback } from "react";
import { haptic } from "@/hooks/useHapticFeedback";

/**
 * Custom hook for triggering confetti animations
 * Different animations for different achievement types
 */
export function useConfetti() {
    /**
     * Basic celebration confetti - used for completing exercises/tasks
     */
    const fireConfetti = useCallback(() => {
        haptic("success");

        confetti({
            particleCount: 100,
            spread: 70,
            origin: { y: 0.6 },
            colors: ["#22c55e", "#16a34a", "#10b981", "#34d399", "#6ee7b7"],
        });
    }, []);

    /**
     * Streak celebration - fire confetti for streak milestones
     * More intense animation for bigger achievements
     */
    const fireStreakConfetti = useCallback((streakDays: number) => {
        haptic("success");

        // Intensity based on streak
        const intensity = Math.min(streakDays / 30, 1);
        const particleCount = 50 + Math.floor(intensity * 150);

        // Fire from both sides
        const defaults = {
            origin: { y: 0.7 },
            colors: ["#f97316", "#fb923c", "#fdba74", "#fed7aa", "#ffedd5"],
        };

        confetti({
            ...defaults,
            particleCount,
            angle: 60,
            spread: 55,
            origin: { x: 0, y: 0.65 },
        });

        confetti({
            ...defaults,
            particleCount,
            angle: 120,
            spread: 55,
            origin: { x: 1, y: 0.65 },
        });

        // Extra burst for big milestones
        if (streakDays >= 30) {
            setTimeout(() => {
                confetti({
                    particleCount: 200,
                    spread: 100,
                    origin: { y: 0.5 },
                    colors: ["#fbbf24", "#f59e0b", "#d97706"],
                });
            }, 200);
        }
    }, []);

    /**
     * Badge earned celebration - special animation for unlocking achievements
     */
    const fireBadgeConfetti = useCallback(() => {
        haptic("success");

        // Staggered confetti bursts
        const duration = 1500;
        const animationEnd = Date.now() + duration;
        const colors = ["#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe"];

        const frame = () => {
            confetti({
                particleCount: 4,
                angle: 60,
                spread: 55,
                origin: { x: 0, y: 0.6 },
                colors,
            });
            confetti({
                particleCount: 4,
                angle: 120,
                spread: 55,
                origin: { x: 1, y: 0.6 },
                colors,
            });

            if (Date.now() < animationEnd) {
                requestAnimationFrame(frame);
            }
        };

        frame();
    }, []);

    /**
     * Workout complete celebration - for completing all exercises in a day
     */
    const fireWorkoutComplete = useCallback(() => {
        haptic("success");

        // Big burst from center
        confetti({
            particleCount: 150,
            spread: 100,
            origin: { y: 0.6 },
            colors: ["#22c55e", "#10b981", "#14b8a6", "#06b6d4"],
        });

        // Stars falling
        setTimeout(() => {
            confetti({
                particleCount: 50,
                spread: 60,
                origin: { y: 0 },
                gravity: 0.8,
                shapes: ["star"],
                colors: ["#fbbf24", "#f59e0b"],
            });
        }, 300);
    }, []);

    /**
     * First workout ever - extra special celebration
     */
    const fireFirstWorkout = useCallback(() => {
        haptic("success");

        // Multiple bursts with delay
        const fire = (particleRatio: number, opts: confetti.Options) => {
            confetti({
                origin: { y: 0.7 },
                colors: ["#22c55e", "#16a34a", "#fbbf24", "#f59e0b", "#8b5cf6"],
                ...opts,
                particleCount: Math.floor(200 * particleRatio),
            });
        };

        fire(0.25, { spread: 26, startVelocity: 55 });
        fire(0.2, { spread: 60 });
        fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
        fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 });
        fire(0.1, { spread: 120, startVelocity: 45 });
    }, []);

    return {
        fireConfetti,
        fireStreakConfetti,
        fireBadgeConfetti,
        fireWorkoutComplete,
        fireFirstWorkout,
    };
}

export default useConfetti;

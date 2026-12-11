// mobile/src/hooks/useConfetti.ts
import { useRef, useCallback } from 'react';

/**
 * Confetti hook for React Native
 * Uses react-native-confetti-cannon
 * 
 * Usage:
 * 1. Add ref: const confettiRef = useRef<any>(null);
 * 2. Add component: <ConfettiCannon ref={confettiRef} ... />
 * 3. Use hook: const { fire } = useConfetti(confettiRef);
 * 4. Call: fire();
 */

export type ConfettiConfig = {
    count?: number;
    origin?: { x: number; y: number };
    fadeOut?: boolean;
    explosionSpeed?: number;
    fallSpeed?: number;
    colors?: string[];
};

const DEFAULT_COLORS = ['#22c55e', '#16a34a', '#10b981', '#34d399', '#6ee7b7'];
const STREAK_COLORS = ['#f97316', '#fb923c', '#fdba74', '#fed7aa', '#ffedd5'];
const BADGE_COLORS = ['#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe'];
const WORKOUT_COLORS = ['#22c55e', '#10b981', '#14b8a6', '#06b6d4'];

export function useConfetti(confettiRef: React.RefObject<any>) {
    /**
     * Fire basic celebration confetti
     */
    const fire = useCallback((config?: ConfettiConfig) => {
        if (confettiRef.current?.start) {
            confettiRef.current.start();
        }
    }, [confettiRef]);

    /**
     * Stop confetti animation
     */
    const stop = useCallback(() => {
        if (confettiRef.current?.stop) {
            confettiRef.current.stop();
        }
    }, [confettiRef]);

    return {
        fire,
        stop,
        // Pre-configured animations (use with appropriate ConfettiCannon props)
        configs: {
            basic: {
                count: 100,
                origin: { x: -10, y: 0 },
                fadeOut: true,
                explosionSpeed: 350,
                fallSpeed: 3000,
                colors: DEFAULT_COLORS,
            },
            streak: {
                count: 150,
                origin: { x: -10, y: 0 },
                fadeOut: true,
                explosionSpeed: 400,
                fallSpeed: 2500,
                colors: STREAK_COLORS,
            },
            badge: {
                count: 80,
                origin: { x: -10, y: 0 },
                fadeOut: true,
                explosionSpeed: 300,
                fallSpeed: 3500,
                colors: BADGE_COLORS,
            },
            workout: {
                count: 200,
                origin: { x: -10, y: 0 },
                fadeOut: true,
                explosionSpeed: 450,
                fallSpeed: 2000,
                colors: WORKOUT_COLORS,
            },
        },
    };
}

export default useConfetti;

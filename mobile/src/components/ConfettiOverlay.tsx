// mobile/src/components/ConfettiOverlay.tsx
import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import ConfettiCannon from 'react-native-confetti-cannon';

export type ConfettiType = 'basic' | 'streak' | 'badge' | 'workout';

export type ConfettiOverlayRef = {
    fire: (type?: ConfettiType) => void;
};

const CONFIGS: Record<ConfettiType, { count: number; colors: string[]; explosionSpeed: number; fallSpeed: number }> = {
    basic: {
        count: 100,
        colors: ['#22c55e', '#16a34a', '#10b981', '#34d399', '#6ee7b7'],
        explosionSpeed: 350,
        fallSpeed: 3000,
    },
    streak: {
        count: 150,
        colors: ['#f97316', '#fb923c', '#fdba74', '#fbbf24', '#facc15'],
        explosionSpeed: 400,
        fallSpeed: 2500,
    },
    badge: {
        count: 80,
        colors: ['#8b5cf6', '#a78bfa', '#c4b5fd', '#ddd6fe', '#f3e8ff'],
        explosionSpeed: 300,
        fallSpeed: 3500,
    },
    workout: {
        count: 200,
        colors: ['#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9'],
        explosionSpeed: 450,
        fallSpeed: 2000,
    },
};

/**
 * Confetti overlay component
 * Add to root of screen and control via ref
 * 
 * Usage:
 * const confettiRef = useRef<ConfettiOverlayRef>(null);
 * <ConfettiOverlay ref={confettiRef} />
 * confettiRef.current?.fire('workout');
 */
const ConfettiOverlay = forwardRef<ConfettiOverlayRef>((_, ref) => {
    const { width } = useWindowDimensions();
    const cannonRef = useRef<any>(null);
    const [config, setConfig] = useState(CONFIGS.basic);
    const [key, setKey] = useState(0);

    useImperativeHandle(ref, () => ({
        fire: (type: ConfettiType = 'basic') => {
            setConfig(CONFIGS[type]);
            setKey(k => k + 1);
        },
    }));

    return (
        <View style={styles.container} pointerEvents="none">
            <ConfettiCannon
                key={key}
                ref={cannonRef}
                count={config.count}
                origin={{ x: width / 2, y: -20 }}
                autoStart={key > 0}
                fadeOut
                explosionSpeed={config.explosionSpeed}
                fallSpeed={config.fallSpeed}
                colors={config.colors}
            />
        </View>
    );
});

ConfettiOverlay.displayName = 'ConfettiOverlay';

const styles = StyleSheet.create({
    container: {
        position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
        zIndex: 9999,
    },
});

export default ConfettiOverlay;

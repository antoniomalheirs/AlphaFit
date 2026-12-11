// src/components/PullToRefresh.tsx
// Componente de pull-to-refresh para mobile
// Compatível com React 19 e motion 12+

"use client";

import { useState, useRef, useCallback, type ReactNode } from 'react';
import { motion, useMotionValue, useTransform, useAnimation } from 'motion/react';
import { Loader2, ArrowDown } from 'lucide-react';

interface PullToRefreshProps {
    children: ReactNode;
    onRefresh: () => Promise<void>;
    threshold?: number;
    resistance?: number;
}

export function PullToRefresh({
    children,
    onRefresh,
    threshold = 80,
    resistance = 2.5,
}: PullToRefreshProps) {
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isPulling, setIsPulling] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const startY = useRef(0);
    const currentY = useRef(0);

    const y = useMotionValue(0);
    const controls = useAnimation();

    // Transforma o valor Y em rotação do ícone
    const rotate = useTransform(y, [0, threshold], [0, 180]);
    const opacity = useTransform(y, [0, threshold / 2, threshold], [0, 0.5, 1]);
    const scale = useTransform(y, [0, threshold], [0.8, 1]);

    // Verifica se está no topo da página
    const isAtTop = useCallback(() => {
        if (containerRef.current) {
            return containerRef.current.scrollTop <= 0;
        }
        return window.scrollY <= 0;
    }, []);

    const handleTouchStart = useCallback((e: React.TouchEvent) => {
        if (isRefreshing || !isAtTop()) return;
        startY.current = e.touches[0].clientY;
        setIsPulling(true);
    }, [isRefreshing, isAtTop]);

    const handleTouchMove = useCallback((e: React.TouchEvent) => {
        if (!isPulling || isRefreshing || !isAtTop()) return;

        currentY.current = e.touches[0].clientY;
        const diff = (currentY.current - startY.current) / resistance;

        if (diff > 0) {
            y.set(Math.min(diff, threshold * 1.5));
        }
    }, [isPulling, isRefreshing, isAtTop, resistance, threshold, y]);

    const handleTouchEnd = useCallback(async () => {
        if (!isPulling) return;
        setIsPulling(false);

        const pullDistance = y.get();

        if (pullDistance >= threshold && !isRefreshing) {
            // Trigger refresh
            setIsRefreshing(true);
            await controls.start({ y: threshold / 2 });

            try {
                await onRefresh();
            } finally {
                setIsRefreshing(false);
                await controls.start({ y: 0 });
                y.set(0);
            }
        } else {
            // Reset
            await controls.start({ y: 0 });
            y.set(0);
        }
    }, [isPulling, threshold, isRefreshing, controls, onRefresh, y]);

    return (
        <div
            ref={containerRef}
            className="relative overflow-hidden"
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
        >
            {/* Indicador de refresh */}
            <motion.div
                className="absolute left-0 right-0 flex justify-center pointer-events-none z-10"
                style={{
                    y: useTransform(y, (value) => value - 50),
                    opacity
                }}
            >
                <motion.div
                    className="flex items-center justify-center w-10 h-10 rounded-full bg-primary/10 border border-primary/20"
                    style={{ scale, rotate }}
                >
                    {isRefreshing ? (
                        <Loader2 className="h-5 w-5 text-primary animate-spin" />
                    ) : (
                        <ArrowDown className="h-5 w-5 text-primary" />
                    )}
                </motion.div>
            </motion.div>

            {/* Conteúdo */}
            <motion.div
                animate={controls}
                style={{ y }}
            >
                {children}
            </motion.div>
        </div>
    );
}

export default PullToRefresh;

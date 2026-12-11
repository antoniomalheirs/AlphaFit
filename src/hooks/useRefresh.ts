// src/hooks/useRefresh.ts
// Hook para gerenciar refresh de dados com pull-to-refresh

"use client";

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface UseRefreshOptions {
    /** Recarrega a página via Next.js router */
    useRouterRefresh?: boolean;
    /** Callback customizado de refresh */
    onRefresh?: () => Promise<void>;
    /** Delay mínimo para mostrar loading (melhor UX) */
    minDelay?: number;
}

interface UseRefreshReturn {
    isRefreshing: boolean;
    refresh: () => Promise<void>;
}

export function useRefresh(options: UseRefreshOptions = {}): UseRefreshReturn {
    const {
        useRouterRefresh = true,
        onRefresh,
        minDelay = 500
    } = options;

    const router = useRouter();
    const [isRefreshing, setIsRefreshing] = useState(false);

    const refresh = useCallback(async () => {
        if (isRefreshing) return;

        setIsRefreshing(true);
        const startTime = Date.now();

        try {
            // Executa callback customizado se fornecido
            if (onRefresh) {
                await onRefresh();
            }

            // Refresh via router (revalida dados do servidor)
            if (useRouterRefresh) {
                router.refresh();
            }

            // Garante delay mínimo para UX
            const elapsed = Date.now() - startTime;
            if (elapsed < minDelay) {
                await new Promise(r => setTimeout(r, minDelay - elapsed));
            }
        } finally {
            setIsRefreshing(false);
        }
    }, [isRefreshing, onRefresh, useRouterRefresh, router, minDelay]);

    return {
        isRefreshing,
        refresh,
    };
}

export default useRefresh;

// src/components/MeProvider.tsx
// Global MeContext provider para compartilhar dados do usuário
// Integra SWRConfig global para deduplicação de requests

"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import useSWR, { SWRConfig } from "swr";
import { getMe, type Me } from "@/features/auth/api";
import type { ApiError } from "@/lib/apiClient";

// ==========================================
// Context e Types
// ==========================================

type MeContextValue = {
    me: Me | null;
    loading: boolean;
    error: unknown;
    refresh: () => Promise<Me | null | undefined>;
};

const MeContext = createContext<MeContextValue | null>(null);

// ==========================================
// Hook para consumir o contexto
// ==========================================

export function useMe(): MeContextValue {
    const context = useContext(MeContext);
    if (!context) {
        throw new Error("useMe must be used within a MeProvider");
    }
    return context;
}

// ==========================================
// Provider interno (com lógica de fetch)
// ==========================================

function MeProviderInner({ children }: { children: ReactNode }) {
    const fetcher = async () => {
        try {
            return await getMe();
        } catch (error) {
            const err = error as ApiError;
            // 401 = não autenticado → tratamos como "sem usuário", sem erro
            if (err && typeof err.status === "number" && err.status === 401) {
                return null;
            }
            throw error;
        }
    };

    const { data, error, isLoading, mutate } = useSWR("/api/me", fetcher, {
        dedupingInterval: 30000, // 30s - evita requests duplicados mais agressivamente
        revalidateOnFocus: false, // Não refetch ao focar janela
        revalidateOnReconnect: true, // Refetch ao reconectar
        revalidateIfStale: false, // Não refaz request se dados estiverem "stale"
    });

    const value = useMemo<MeContextValue>(
        () => ({
            me: data ?? null,
            loading: isLoading,
            error,
            refresh: () => mutate(),
        }),
        [data, isLoading, error, mutate]
    );

    return <MeContext.Provider value={value}>{children}</MeContext.Provider>;
}

// ==========================================
// Provider principal com SWRConfig global
// ==========================================

type MeProviderProps = {
    children: ReactNode;
};

export function MeProvider({ children }: MeProviderProps) {
    return (
        <SWRConfig
            value={{
                dedupingInterval: 5000, // 5s - global deduplication
                revalidateOnFocus: false, // Não refetch ao focar
                revalidateIfStale: true, // Revalida dados stale em background
                errorRetryCount: 3, // Retry em caso de erro
                errorRetryInterval: 3000, // 3s entre retries
                provider: () => new Map(), // Cache compartilhado entre hooks
            }}
        >
            <MeProviderInner>{children}</MeProviderInner>
        </SWRConfig>
    );
}

export default MeProvider;

// src/hooks/useOfflineAwareData.ts
// Hook genérico para dados com fallback offline
// Tenta API primeiro, fallback para IndexedDB quando offline

"use client";

import { useState, useEffect, useCallback, useRef } from 'react';
import useSWR, { SWRConfiguration } from 'swr';
import { useOnlineStatus } from './useOffline';

export interface OfflineAwareResult<T> {
    data: T;
    hasData: boolean;
    loading: boolean;
    error: unknown;
    isOffline: boolean;
    isStale: boolean; // true quando dados são do cache offline
    refresh: () => Promise<T | undefined>;
}

interface UseOfflineAwareDataOptions<T, OfflineT = T> {
    /**
     * Chave única para SWR cache
     */
    key: readonly unknown[];
    /**
     * Função para buscar dados da API (quando online)
     */
    fetcher: () => Promise<T>;
    /**
     * Função para buscar dados do IndexedDB (quando offline)
     */
    offlineFetcher: () => Promise<OfflineT>;
    /**
     * Valor default quando não há dados
     */
    defaultValue: T;
    /**
     * Função opcional para transformar dados offline para o formato esperado
     */
    transformOffline?: (data: OfflineT) => T;
    /**
     * Configurações adicionais do SWR
     */
    swrOptions?: SWRConfiguration<T>;
}

/**
 * Hook que fornece dados com fallback automático para offline.
 * - Quando online: usa SWR para buscar da API
 * - Quando offline ou API falha: retorna dados do IndexedDB
 * - Retorna indicadores de estado offline/stale para a UI
 */
export function useOfflineAwareData<T, OfflineT = T>({
    key,
    fetcher,
    offlineFetcher,
    defaultValue,
    transformOffline,
    swrOptions,
}: UseOfflineAwareDataOptions<T, OfflineT>): OfflineAwareResult<T> {
    const isOnline = useOnlineStatus();
    const [offlineData, setOfflineData] = useState<T | null>(null);
    const [loadingOffline, setLoadingOffline] = useState(false);
    const [offlineError, setOfflineError] = useState<unknown>(null);
    const hasFetchedOffline = useRef(false);
    const offlineFetchInFlightRef = useRef(false);
    const prevKeyRef = useRef<string | null>(null);
    const offlineFetcherRef = useRef(offlineFetcher);
    const transformOfflineRef = useRef(transformOffline);
    useEffect(() => {
        offlineFetcherRef.current = offlineFetcher;
        transformOfflineRef.current = transformOffline;
    }, [offlineFetcher, transformOffline]);
    const keyString = JSON.stringify(key);

    // Reset offline state when key changes (e.g., taskId changes)
    useEffect(() => {
        if (prevKeyRef.current !== null && prevKeyRef.current !== keyString) {
            hasFetchedOffline.current = false;
            setOfflineData(null);
            setOfflineError(null);
        }
        prevKeyRef.current = keyString;
    }, [keyString]);

    // SWR para dados online
    const {
        data: onlineData,
        error: onlineError,
        isLoading: onlineLoading,
        mutate,
    } = useSWR<T>(
        // Só usa SWR quando online
        isOnline ? key : null,
        fetcher,
        {
            revalidateOnFocus: false,
            revalidateOnReconnect: true,
            // IMPORTANTE: Limitar retries para evitar loop infinito
            errorRetryCount: 2, // Máximo 2 tentativas
            errorRetryInterval: 5000, // Esperar 5s entre tentativas
            dedupingInterval: 60000, // Não repetir a mesma requisição por 60s
            shouldRetryOnError: false, // Não fazer retry automático - usar dados offline
            ...swrOptions,
            onError: (err) => {
                console.warn('[OfflineAware] API error, will try offline:', err);
                // Quando API falha, tenta carregar dados offline
                loadOfflineData();
            },
        }
    );

    // Carrega dados offline do IndexedDB
    const loadOfflineData = useCallback(async () => {
        if (offlineFetchInFlightRef.current) return;

        offlineFetchInFlightRef.current = true;
        const requestKey = keyString;
        setLoadingOffline(true);
        try {
            const data = await offlineFetcherRef.current();
            const transform = transformOfflineRef.current;
            const transformed = transform
                ? transform(data)
                : (data as unknown as T);
            if (prevKeyRef.current === requestKey) {
                setOfflineData(transformed);
                setOfflineError(null);
                hasFetchedOffline.current = true;
            }
        } catch (err) {
            if (prevKeyRef.current === requestKey) {
                setOfflineError(err);
            }
        } finally {
            offlineFetchInFlightRef.current = false;
            setLoadingOffline(false);
        }
    }, [keyString]);

    // FALLBACK DE SEGURANÇA: Monitorar erro do SWR explicitamente
    // Algumas vezes o callback onError não dispara ou é silenciado.
    useEffect(() => {
        if (onlineError) {
            console.warn('[OfflineAware] SWR Error detectado via efeito, forçando carga offline:', onlineError);
            loadOfflineData();
        }
    }, [onlineError, loadOfflineData]);

    // Quando fica offline, carrega dados do IndexedDB
    useEffect(() => {
        if (!isOnline && !hasFetchedOffline.current && !loadingOffline) {
            // loadOfflineData vai setar hasFetchedOffline.current = true após sucesso
            loadOfflineData();
        }
        // Reset flag quando volta online para permitir re-fetch se ficar offline novamente
        if (isOnline) {
            hasFetchedOffline.current = false;
        }
    }, [isOnline, loadOfflineData, loadingOffline]);

    // Também carrega offline se não temos dados online e estamos offline
    useEffect(() => {
        if (!isOnline && !onlineData && !offlineData && !loadingOffline) {
            loadOfflineData();
        }
    }, [isOnline, onlineData, offlineData, loadingOffline, loadOfflineData]);

    // Determina quais dados usar
    // PRIORIDADE:
    // 1. Se temos dados online E estamos online → usa online
    // 2. Se temos dados offline (não importa status de conexão) → usa offline
    // 3. Fallback para defaultValue
    const hasOfflineData = offlineData !== null;
    const hasOnlineData = onlineData !== null && onlineData !== undefined;

    // CRITICAL: Preferir offlineData quando não temos onlineData válido
    // Isso é especialmente importante no reload offline:
    // - isOnline pode ser true no início (SSR hydration)
    // - mas onlineData ainda não carregou (ou vai falhar)
    // - então usamos offlineData que já foi carregado
    let finalData: T;
    if (hasOnlineData && isOnline) {
        finalData = onlineData;
    } else if (hasOfflineData) {
        finalData = offlineData;
    } else {
        finalData = defaultValue;
    }

    const isStale = !isOnline || (!hasOnlineData && hasOfflineData);

    // CRITICAL FIX: Se já temos dados offline carregados, NÃO mostrar loading
    // Isso evita loading infinito quando SWR falha mas temos cache offline
    const loading = hasOfflineData
        ? false
        : (isOnline ? onlineLoading : loadingOffline);

    const error = isOnline ? onlineError : offlineError;

    // Refresh function
    const refresh = useCallback(async () => {
        if (isOnline) {
            return mutate();
        } else {
            return loadOfflineData().then(() => offlineData as T | undefined);
        }
    }, [isOnline, mutate, loadOfflineData, offlineData]);

    return {
        data: finalData,
        hasData: isOnline ? hasOnlineData || hasOfflineData : hasOfflineData,
        loading,
        error,
        isOffline: !isOnline,
        isStale,
        refresh,
    };
}

/**
 * Hook simplificado para verificar se o usuário está offline
 * Rexportado de useOffline para conveniência
 */
export { useOnlineStatus };

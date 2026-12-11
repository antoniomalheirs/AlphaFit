// src/hooks/useNetworkErrorToast.ts
// Hook que mostra toast notifications para erros de rede
"use client";

import { useEffect, useRef } from "react";
import { useOnlineStatus } from "@/hooks/useOffline";
import { useToast } from "@/components/ui/toast";

/**
 * Hook que monitora o status da rede e mostra toasts apropriados.
 * - Mostra toast de erro quando fica offline
 * - Mostra toast de sucesso quando reconecta
 */
export function useNetworkErrorToast() {
    const isOnline = useOnlineStatus();
    const { showToast } = useToast();
    const wasOnline = useRef(true);
    const hasShownOfflineToast = useRef(false);

    useEffect(() => {
        // Skip na primeira renderização e no SSR
        if (typeof window === "undefined") return;

        // Detecta mudança de online para offline
        if (wasOnline.current && !isOnline) {
            showToast({
                variant: "warning",
                title: "Você está offline",
                description: "Algumas funcionalidades podem não funcionar. Verifique sua conexão.",
                duration: 6000,
            });
            hasShownOfflineToast.current = true;
        }

        // Detecta mudança de offline para online
        if (!wasOnline.current && isOnline && hasShownOfflineToast.current) {
            showToast({
                variant: "success",
                title: "Conexão restaurada",
                description: "Você está online novamente!",
                duration: 3000,
            });
            hasShownOfflineToast.current = false;
        }

        wasOnline.current = isOnline;
    }, [isOnline, showToast]);

    return { isOnline };
}

/**
 * Componente que ativa notificações de rede globalmente.
 * Coloque no layout raiz da aplicação.
 */
export function NetworkErrorToastProvider() {
    useNetworkErrorToast();
    return null;
}

export default NetworkErrorToastProvider;

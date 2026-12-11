// src/hooks/useNativePushNotifications.ts
// Hook híbrido: usa Capacitor Push em Android, Web Push em browser
// Usa importação dinâmica para evitar erros no ambiente web/SSR

"use client";

import { useState, useEffect, useCallback } from "react";

type PermissionState = "granted" | "denied" | "default" | "prompt" | "unsupported";

interface NativePushState {
    isSupported: boolean;
    isNative: boolean;
    permission: PermissionState;
    isLoading: boolean;
    token: string | null;
    error: string | null;
}

interface NativePushActions {
    requestPermission: () => Promise<void>;
    register: () => Promise<void>;
}

// Estado padrão para quando não é nativo
const defaultState: NativePushState = {
    isSupported: false,
    isNative: false,
    permission: "default",
    isLoading: false,
    token: null,
    error: null,
};

export function useNativePushNotifications(): NativePushState & NativePushActions {
    const [state, setState] = useState<NativePushState>({
        ...defaultState,
        isLoading: true,
    });

    useEffect(() => {
        const init = async () => {
            // Verifica se está no browser
            if (typeof window === "undefined") {
                setState(defaultState);
                return;
            }

            try {
                // Importação dinâmica do Capacitor Core
                const { Capacitor } = await import("@capacitor/core");

                // Verifica se está rodando no Capacitor (Android/iOS)
                const isNative = Capacitor.isNativePlatform();

                if (!isNative) {
                    // Não é nativo, usa Web Push (outro hook)
                    setState(defaultState);
                    return;
                }

                // É nativo, importa o plugin de push
                const { PushNotifications } = await import("@capacitor/push-notifications");

                // Verifica permissões
                const permStatus = await PushNotifications.checkPermissions();
                setState({
                    isSupported: true,
                    isNative: true,
                    permission: permStatus.receive as PermissionState,
                    isLoading: false,
                    token: null,
                    error: null,
                });
            } catch (err) {
                console.error("[NativePush] Erro na inicialização:", err);
                setState(defaultState);
            }
        };

        init();
    }, []);

    const requestPermission = useCallback(async () => {
        if (!state.isNative) return;

        setState((prev) => ({ ...prev, isLoading: true }));

        try {
            const { PushNotifications } = await import("@capacitor/push-notifications");
            const result = await PushNotifications.requestPermissions();
            setState((prev) => ({
                ...prev,
                permission: result.receive as PermissionState,
                isLoading: false,
            }));
        } catch (err) {
            console.error("[NativePush] Erro ao solicitar permissão:", err);
            setState((prev) => ({
                ...prev,
                isLoading: false,
                error: "Erro ao solicitar permissão",
            }));
        }
    }, [state.isNative]);

    const register = useCallback(async () => {
        if (!state.isNative || state.permission !== "granted") return;

        setState((prev) => ({ ...prev, isLoading: true }));

        try {
            const { PushNotifications } = await import("@capacitor/push-notifications");

            // Registra listeners
            await PushNotifications.addListener("registration", (token) => {
                setState((prev) => ({
                    ...prev,
                    token: token.value,
                    isLoading: false,
                }));

                // Salva token FCM no servidor
                saveFCMToken(token.value);
            });

            await PushNotifications.addListener("registrationError", (err) => {
                console.error("[NativePush] Erro de registro:", err);
                setState((prev) => ({
                    ...prev,
                    isLoading: false,
                    error: err.error,
                }));
            });

            await PushNotifications.addListener("pushNotificationReceived", () => {
                });

            await PushNotifications.addListener("pushNotificationActionPerformed", (action) => {
                // Navegar para a URL da notificação se houver
                const url = action.notification.data?.url;
                if (url && typeof window !== "undefined") {
                    window.location.href = url;
                }
            });

            // Registra no FCM
            await PushNotifications.register();
        } catch (err) {
            console.error("[NativePush] Erro ao registrar:", err);
            setState((prev) => ({
                ...prev,
                isLoading: false,
                error: "Erro ao registrar para notificações",
            }));
        }
    }, [state.isNative, state.permission]);

    return {
        ...state,
        requestPermission,
        register,
    };
}

// Função auxiliar para salvar o token FCM no servidor
async function saveFCMToken(token: string) {
    try {
        const response = await fetch("/api/push/fcm-register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
        });

        if (!response.ok) {
            console.error("[NativePush] Erro ao salvar token no servidor");
        } else {
            }
    } catch (err) {
        console.error("[NativePush] Erro ao salvar token:", err);
    }
}


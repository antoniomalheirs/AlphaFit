// src/hooks/usePushNotifications.ts
'use client';

import { useState, useEffect, useCallback } from 'react';

type PermissionState = 'default' | 'granted' | 'denied' | 'unsupported' | 'insecure_context';

interface UsePushNotificationsReturn {
    /** Estado atual da permissão */
    permission: PermissionState;
    /** Se o usuário está inscrito para receber notificações */
    isSubscribed: boolean;
    /** Se está processando alguma operação */
    isLoading: boolean;
    /** Se o navegador suporta push notifications */
    isSupported: boolean;
    /** Último erro ocorrido */
    error: string | null;
    /** Função para se inscrever */
    subscribe: () => Promise<boolean>;
    /** Função para cancelar inscrição */
    unsubscribe: () => Promise<boolean>;
    /** Função para disparar notificação de teste (ambiente não-produção) */
    sendTest: () => Promise<{ success: boolean; message: string }>;
}

/**
 * Hook para gerenciar Push Notifications no cliente
 * 
 * @example
 * ```tsx
 * const { isSubscribed, subscribe, unsubscribe } = usePushNotifications();
 * 
 * return (
 *   <button onClick={isSubscribed ? unsubscribe : subscribe}>
 *     {isSubscribed ? 'Desativar' : 'Ativar'} Notificações
 *   </button>
 * );
 * ```
 */
function extractApiErrorMessage(payload: unknown, fallback: string): string {
    if (!payload || typeof payload !== 'object') return fallback;
    const record = payload as Record<string, unknown>;
    if (typeof record.error === 'string' && record.error.trim()) return record.error;
    if (record.error && typeof record.error === 'object') {
        const errObj = record.error as Record<string, unknown>;
        if (typeof errObj.message === 'string' && errObj.message.trim()) return errObj.message;
    }
    if (typeof record.message === 'string' && record.message.trim()) return record.message;
    return fallback;
}

export function usePushNotifications(): UsePushNotificationsReturn {
    const [permission, setPermission] = useState<PermissionState>('default');
    const [isSubscribed, setIsSubscribed] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const checkSubscription = useCallback(async () => {
        try {
            const existingReg =
                (await navigator.serviceWorker.getRegistration('/push-sw.js')) ||
                (await navigator.serviceWorker.getRegistration('/sw.js')) ||
                (await navigator.serviceWorker.getRegistration());

            if (!existingReg) {
                setIsSubscribed(false);
                setIsLoading(false);
                return;
            }

            const subscription = await existingReg.pushManager.getSubscription();
            setIsSubscribed(subscription !== null);
        } catch (err) {
            console.error('[Push] Erro ao verificar subscription:', err);
            setIsSubscribed(false);
        } finally {
            setIsLoading(false);
        }
    }, []);

    // Verifica suporte e estado atual ao montar
    useEffect(() => {
        if (typeof window !== 'undefined' && !window.isSecureContext) {
            setPermission('insecure_context');
            setIsLoading(false);
            return;
        }

        if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') {
            setPermission('unsupported');
            setIsLoading(false);
            return;
        }

        setPermission(Notification.permission as PermissionState);
        void checkSubscription();

        let permStatus: PermissionStatus | null = null;
        const onChange = () => {
            setPermission(Notification.permission as PermissionState);
            void checkSubscription();
        };

        if (navigator.permissions?.query) {
            navigator.permissions
                .query({ name: 'notifications' })
                .then((status) => {
                    permStatus = status;
                    status.addEventListener('change', onChange);
                })
                .catch(() => undefined);
        }

        return () => {
            permStatus?.removeEventListener('change', onChange);
        };
    }, [checkSubscription]);

    // Registra service worker e aguarda estar ativo (com fallback para /push-sw.js)
    const registerServiceWorker = useCallback(async (): Promise<ServiceWorkerRegistration> => {
        if (!('serviceWorker' in navigator)) {
            throw new Error('Service Worker não suportado neste navegador.');
        }

        const waitForActive = async (reg: ServiceWorkerRegistration, timeoutMs = 4000): Promise<ServiceWorkerRegistration> => {
            if (reg.active) return reg;
            const sw = reg.installing || reg.waiting;
            if (!sw) return await navigator.serviceWorker.ready;

            return await new Promise<ServiceWorkerRegistration>((resolve, reject) => {
                const timer = setTimeout(() => {
                    reject(new Error('Service Worker demorou para ativar.'));
                }, timeoutMs);

                const onStateChange = () => {
                    if (sw.state === 'activated') {
                        clearTimeout(timer);
                        sw.removeEventListener('statechange', onStateChange);
                        resolve(reg);
                    } else if (sw.state === 'redundant') {
                        clearTimeout(timer);
                        sw.removeEventListener('statechange', onStateChange);
                        reject(new Error('Service Worker falhou na instalação.'));
                    }
                };
                sw.addEventListener('statechange', onStateChange);
            });
        };

        const preferPushSw = process.env.NODE_ENV !== 'production';
        const candidates = preferPushSw ? ['/push-sw.js'] : ['/sw.js', '/push-sw.js'];

        for (const swPath of candidates) {
            try {
                const existingReg = await navigator.serviceWorker.getRegistration(swPath);
                const reg =
                    existingReg ||
                    (await navigator.serviceWorker.register(swPath, { scope: '/' }));
                return await waitForActive(reg);
            } catch (err) {
                console.warn(`[Push] Falha ao registrar ${swPath}:`, err);
            }
        }

        throw new Error('Não foi possível registrar o Service Worker para notificações.');
    }, []);

    // Solicita permissão e inscreve
    const subscribe = useCallback(async (): Promise<boolean> => {
        setIsLoading(true);
        setError(null);

        try {
            const result = await Notification.requestPermission();
            setPermission(result as PermissionState);

            if (result !== 'granted') {
                setError('Permissão de notificações não concedida no navegador.');
                return false;
            }

            const registration = await registerServiceWorker();

            const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
            if (!vapidPublicKey) {
                throw new Error('Chave VAPID pública não configurada.');
            }

            const existingSub = await registration.pushManager.getSubscription();
            const subscription =
                existingSub ||
                (await registration.pushManager.subscribe({
                    userVisibleOnly: true,
                    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
                }));

            const response = await fetch('/api/push/subscribe', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    ...subscription.toJSON(),
                    type: 'web',
                    platform: 'web',
                }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(extractApiErrorMessage(errorData, 'Erro ao salvar subscription no servidor.'));
            }

            setIsSubscribed(true);
            return true;
        } catch (err) {
            const rawMessage = err instanceof Error ? err.message : '';
            const message = rawMessage.toLowerCase().includes('push service error')
                ? 'O serviço de push do navegador falhou. Se estiver usando Brave, ative "Serviços do Google para mensagens push" nas configurações; se estiver em aba anônima, use uma janela normal.'
                : rawMessage || 'Erro ao ativar notificações push.';
            console.error('[Push] Erro ao inscrever:', err);
            setError(message);
            return false;
        } finally {
            setIsLoading(false);
        }
    }, [registerServiceWorker]);

    // Cancela inscrição
    const unsubscribe = useCallback(async (): Promise<boolean> => {
        setIsLoading(true);
        setError(null);

        try {
            const registration =
                (await navigator.serviceWorker.getRegistration('/push-sw.js')) ||
                (await navigator.serviceWorker.getRegistration('/sw.js')) ||
                (await navigator.serviceWorker.getRegistration());
            const subscription = registration
                ? await registration.pushManager.getSubscription()
                : null;

            if (subscription) {
                const response = await fetch('/api/push/unsubscribe', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ endpoint: subscription.endpoint, type: 'web' }),
                });
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(extractApiErrorMessage(errorData, 'Erro ao remover inscrição no servidor.'));
                }

                await subscription.unsubscribe();
            }

            setIsSubscribed(false);
            return true;
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Erro ao desativar notificações.';
            console.error('[Push] Erro ao cancelar subscription:', err);
            setError(message);
            return false;
        } finally {
            setIsLoading(false);
        }
    }, []);

    const sendTest = useCallback(async (): Promise<{ success: boolean; message: string }> => {
        try {
            const response = await fetch('/api/push/test', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
            });
            const raw = await response.json().catch(() => ({}));
            const payload =
                raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object'
                    ? (raw.data as Record<string, unknown>)
                    : (raw as Record<string, unknown>);

            if (!response.ok) {
                return {
                    success: false,
                    message: extractApiErrorMessage(raw, 'Falha ao enviar notificação de teste.'),
                };
            }

            const msg =
                typeof payload?.message === 'string' && payload.message.trim()
                    ? payload.message
                    : 'Notificação de teste enviada.';

            return {
                success: Boolean(payload?.success ?? raw?.ok ?? true),
                message: msg,
            };
        } catch {
            return {
                success: false,
                message: 'Erro de conexão ao enviar notificação de teste.',
            };
        }
    }, []);

    return {
        permission,
        isSubscribed,
        isLoading,
        isSupported: permission !== 'unsupported' && permission !== 'insecure_context',
        error,
        subscribe,
        unsubscribe,
        sendTest,
    };
}

/**
 * Converte string base64 do VAPID key para Uint8Array
 * Necessário para o pushManager.subscribe()
 */
function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }

    return outputArray.buffer as ArrayBuffer;
}

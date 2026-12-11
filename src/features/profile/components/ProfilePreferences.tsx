// src/features/profile/components/ProfilePreferences.tsx
"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Bell, BellRing, Smartphone, AlertCircle, Loader2, Send } from "lucide-react";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import { useNativePushNotifications } from "@/hooks/useNativePushNotifications";

export default function ProfilePreferences() {
    const [mounted, setMounted] = useState(false);
    const [testingPush, setTestingPush] = useState(false);
    const [testResult, setTestResult] = useState<string | null>(null);
    const [nativeSettingsMessage, setNativeSettingsMessage] = useState<string | null>(null);

    // Web Push Notifications Hook (browser)
    const webPush = usePushNotifications();

    // Native Push Notifications Hook (Capacitor Android)
    const nativePush = useNativePushNotifications();

    // Determina qual usar baseado no ambiente
    const isNative = nativePush.isNative;
    const pushLoading = isNative ? nativePush.isLoading : webPush.isLoading;
    const isSupported = isNative ? nativePush.isSupported : webPush.isSupported;
    const permission = isNative ? nativePush.permission : webPush.permission;
    const isSubscribed = isNative
        ? (nativePush.permission === 'granted' && !!nativePush.token)
        : webPush.isSubscribed;

    useEffect(() => {
        setMounted(true);
    }, []);

    // Funções de subscribe/unsubscribe híbridas
    const handleSubscribe = async () => {
        setNativeSettingsMessage(null);
        if (isNative) {
            await nativePush.requestPermission();
            await nativePush.register();
        } else {
            await webPush.subscribe();
        }
    };

    const handleUnsubscribe = async () => {
        if (isNative) {
            setNativeSettingsMessage("Para desativar alertas neste dispositivo, abra as configurações do Android e desative as notificações do AlphaFit.");
        } else {
            await webPush.unsubscribe();
        }
    };

    if (!mounted) {
        return (
            <div className="rounded-2xl border border-border-subtle bg-surface p-4 animate-pulse lg:p-5">
                <div className="h-72 bg-surface-muted/30 rounded-xl" />
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4 lg:space-y-6"
        >
            {/* Notifications Card */}
            <div className="rounded-2xl border border-border-subtle bg-surface shadow-sm">
                <header className="flex items-start gap-3 border-b border-border-subtle/60 px-4 py-3 lg:gap-4 lg:px-5 lg:py-4">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                            <Bell className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-foreground">Notificações</p>
                            <p className="text-xs text-muted-foreground">Gerencie como você recebe alertas</p>
                        </div>
                    </div>
                </header>

                <div className="space-y-3 p-4 lg:space-y-4 lg:p-5">
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-muted/20 p-3 lg:gap-4 lg:p-4">
                        <div className="space-y-1">
                            <p className="text-sm font-medium text-foreground">Notificações por e-mail</p>
                            <p className="text-xs text-muted-foreground">
                                A configuração de alertas por e-mail ainda não está disponível.
                            </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-border-subtle px-3 py-1 text-xs font-medium text-muted-foreground">
                            Em breve
                        </span>
                    </div>

                    {/* Push Notifications Toggle */}
                    <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-muted/20 p-3 lg:p-4">
                        <div className="flex items-start gap-3">
                            <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${isSubscribed ? "bg-primary/10" : "bg-surface-muted/50"
                                }`}>
                                {isSubscribed ? (
                                    <BellRing className="h-4 w-4 text-primary" />
                                ) : (
                                    <Smartphone className="h-4 w-4 text-muted-foreground" />
                                )}
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-foreground">Notificações Push</p>
                                <p className="text-xs text-muted-foreground">
                                    {!isSupported
                                        ? "Seu navegador não suporta notificações push"
                                        : permission === "denied"
                                            ? "Bloqueado nas configurações do navegador"
                                            : "Receba alertas em tempo real no seu dispositivo"
                                    }
                                </p>
                            </div>
                        </div>

                        {!isSupported ? (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <AlertCircle className="h-3.5 w-3.5" />
                                Não suportado
                            </div>
                        ) : permission === "denied" ? (
                            <div className="flex items-center gap-1.5 text-xs text-amber-500">
                                <AlertCircle className="h-3.5 w-3.5" />
                                Bloqueado
                            </div>
                        ) : (
                            <button
                                type="button"
                                role="switch"
                                aria-checked={isSubscribed}
                                aria-label="Notificações push"
                                onClick={() => isSubscribed ? handleUnsubscribe() : handleSubscribe()}
                                disabled={pushLoading}
                                className="relative h-11 w-14 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
                            >
                                {pushLoading ? (
                                    <span className="absolute left-1/2 top-1/2 h-6 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface-muted" aria-hidden="true">
                                        <Loader2 className="absolute inset-0 m-auto h-4 w-4 animate-spin text-muted-foreground" />
                                    </span>
                                ) : (
                                    <span className={`absolute left-1/2 top-1/2 h-6 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors ${isSubscribed ? "bg-primary" : "bg-surface-muted"}`} aria-hidden="true">
                                        <span className={`absolute left-1 top-1 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${isSubscribed ? "translate-x-5" : "translate-x-0"}`} />
                                    </span>
                                )}
                            </button>
                        )}
                    </div>

                    {nativeSettingsMessage && (
                        <p role="status" className="rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs text-muted-foreground">
                            {nativeSettingsMessage}
                        </p>
                    )}

                    {/* Test Push Button - só mostra se inscrito */}
                    {isSubscribed && (
                        <div className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface-muted/20 p-3 lg:p-4">
                            <div className="space-y-1">
                                <p className="text-sm font-medium text-foreground">Testar Notificação</p>
                                <p className="text-xs text-muted-foreground">
                                    Envie uma notificação de teste para este dispositivo
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={async () => {
                                    setTestingPush(true);
                                    setTestResult(null);
                                    try {
                                        const res = await fetch('/api/push/test', { method: 'POST' });
                                        const data = await res.json();
                                        setTestResult(data.message || data.error || 'Enviado!');
                                    } catch {
                                        setTestResult('Erro ao enviar');
                                    } finally {
                                        setTestingPush(false);
                                    }
                                }}
                                disabled={testingPush}
                                className="flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
                            >
                                {testingPush ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Send className="h-3.5 w-3.5" />
                                )}
                                Enviar Teste
                            </button>
                        </div>
                    )}

                    {testResult && (
                        <p role="status" aria-live="polite" className={`text-xs ${testResult.includes('Erro') || testResult.includes('Nenhuma') ? 'text-danger' : 'text-primary'}`}>
                            {testResult}
                        </p>
                    )}

                    <p className="text-xs text-muted-foreground">
                        As notificações push dependem da permissão concedida neste dispositivo.
                    </p>
                </div>
            </div>
        </motion.div>
    );
}

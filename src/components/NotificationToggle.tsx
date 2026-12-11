// src/components/NotificationToggle.tsx
'use client';

import { usePushNotifications } from '@/hooks/usePushNotifications';
import { Bell, BellOff, BellRing, Loader2, AlertCircle, Send } from 'lucide-react';
import { useState } from 'react';

interface NotificationToggleProps {
    /** Variante de exibição */
    variant?: 'button' | 'switch' | 'compact';
    /** Classes CSS adicionais */
    className?: string;
    /** Callback quando o estado muda */
    onStatusChange?: (isSubscribed: boolean) => void;
}

/**
 * Componente para ativar/desativar notificações push
 * 
 * @example
 * ```tsx
 * // Botão completo (padrão)
 * <NotificationToggle />
 * 
 * // Apenas ícone compacto (para header/navbar)
 * <NotificationToggle variant="compact" />
 * 
 * // Com callback
 * <NotificationToggle onStatusChange={(enabled) => console.log('Notificações:', enabled)} />
 * ```
 */
export function NotificationToggle({
    variant = 'button',
    className = '',
    onStatusChange,
}: NotificationToggleProps) {
    const {
        permission,
        isSubscribed,
        isLoading,
        isSupported,
        error,
        subscribe,
        unsubscribe,
        sendTest,
    } = usePushNotifications();

    const [showTooltip, setShowTooltip] = useState(false);
    const [testFeedback, setTestFeedback] = useState<{ ok: boolean; text: string } | null>(null);
    const [sendingTest, setSendingTest] = useState(false);

    // Se não suporta push notifications (ou está em HTTP não-seguro no celular)
    if (!isSupported) {
        const unsupportedText =
            permission === 'insecure_context'
                ? 'Notificações push exigem HTTPS neste endereço (HTTP local só funciona em localhost).'
                : 'Notificações não suportadas';

        if (variant === 'compact') {
            return (
                <div className="relative" title={unsupportedText}>
                    <BellOff className="w-5 h-5 text-zinc-500" />
                </div>
            );
        }

        return (
            <div className={`flex items-center gap-2 text-muted-foreground text-xs ${className}`}>
                <BellOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{unsupportedText}</span>
            </div>
        );
    }

    // Se o usuário bloqueou as notificações no navegador
    if (permission === 'denied') {
        if (variant === 'compact') {
            return (
                <div
                    className="relative cursor-help"
                    onMouseEnter={() => setShowTooltip(true)}
                    onMouseLeave={() => setShowTooltip(false)}
                >
                    <AlertCircle className="w-5 h-5 text-red-500" />
                    {showTooltip && (
                        <div className="absolute right-0 top-full mt-2 w-48 p-2 bg-zinc-800 rounded-lg text-xs text-zinc-300 shadow-lg z-50">
                            Notificações bloqueadas. Ative nas configurações do navegador.
                        </div>
                    )}
                </div>
            );
        }

        return (
            <div className={`flex items-center gap-2 text-red-400 text-sm ${className}`}>
                <AlertCircle className="w-4 h-4" />
                <span>Notificações bloqueadas no navegador</span>
            </div>
        );
    }

    const handleToggle = async () => {
        setTestFeedback(null);
        const nextSubscribed = !isSubscribed;
        const success = isSubscribed ? await unsubscribe() : await subscribe();

        if (success) {
            onStatusChange?.(nextSubscribed);
        }
    };

    const handleSendTest = async () => {
        setSendingTest(true);
        setTestFeedback(null);
        try {
            const res = await sendTest();
            setTestFeedback({ ok: res.success, text: res.message });
        } finally {
            setSendingTest(false);
        }
    };

    // Variante compacta (apenas ícone)
    if (variant === 'compact') {
        return (
            <button
                onClick={handleToggle}
                disabled={isLoading}
                className={`
          relative p-2 rounded-full transition-all duration-200
          ${isSubscribed
                        ? 'text-green-400 hover:bg-green-500/10'
                        : 'text-zinc-400 hover:bg-zinc-700'
                    }
          disabled:opacity-50 disabled:cursor-not-allowed
          ${className}
        `}
                title={isSubscribed ? 'Notificações ativadas' : 'Ativar notificações'}
            >
                {isLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                ) : isSubscribed ? (
                    <BellRing className="w-5 h-5" />
                ) : (
                    <Bell className="w-5 h-5" />
                )}

                {/* Indicador de ativo */}
                {isSubscribed && !isLoading && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-green-400 rounded-full" />
                )}
            </button>
        );
    }

    // Variante switch (toggle)
    if (variant === 'switch') {
        return (
            <div className={`space-y-2 ${className}`}>
                <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                        {isSubscribed ? (
                            <BellRing className="w-5 h-5 text-emerald-500" aria-hidden="true" />
                        ) : (
                            <Bell className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
                        )}
                        <span className="text-sm font-medium text-foreground">
                            {isSubscribed ? 'Notificações Push ativadas' : 'Notificações Push'}
                        </span>
                    </div>

                    <div className="flex items-center gap-2">
                        {isSubscribed && (
                            <button
                                type="button"
                                onClick={handleSendTest}
                                disabled={sendingTest || isLoading}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-muted px-2.5 py-1 text-xs font-medium text-foreground hover:bg-surface-muted/80 disabled:opacity-50"
                                aria-label="Enviar notificação push de teste"
                            >
                                {sendingTest ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                ) : (
                                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                <span>Testar</span>
                            </button>
                        )}

                        <button
                            type="button"
                            role="switch"
                            aria-checked={isSubscribed}
                            aria-label={isSubscribed ? 'Desativar notificações push' : 'Ativar notificações push'}
                            onClick={handleToggle}
                            disabled={isLoading}
                            className={`
                                relative w-12 h-6 rounded-full transition-colors duration-200
                                ${isSubscribed ? 'bg-emerald-600' : 'bg-surface-muted border border-border-subtle'}
                                disabled:opacity-50 disabled:cursor-not-allowed
                            `}
                        >
                            <span
                                className={`
                                    absolute top-0.5 w-4 h-4 bg-white rounded-full transition-transform duration-200 shadow-sm
                                    ${isSubscribed ? 'translate-x-6' : 'translate-x-1'}
                                `}
                            />
                            {isLoading && (
                                <Loader2 className="absolute inset-0 m-auto w-4 h-4 animate-spin text-muted-foreground" />
                            )}
                        </button>
                    </div>
                </div>

                {error && (
                    <p className="text-xs text-destructive" role="alert">
                        {error}
                    </p>
                )}

                {testFeedback && (
                    <p
                        className={`text-xs ${testFeedback.ok ? 'text-emerald-500' : 'text-destructive'}`}
                        role="status"
                    >
                        {testFeedback.text}
                    </p>
                )}
            </div>
        );
    }

    // Variante botão (padrão)
    return (
        <div className="space-y-1.5">
            <button
                type="button"
                onClick={handleToggle}
                disabled={isLoading}
                className={`
            flex items-center gap-2 px-4 py-2.5 rounded-xl
            font-medium text-sm
            transition-all duration-200
            ${isSubscribed
                        ? 'bg-emerald-600/15 text-emerald-500 border border-emerald-600/30 hover:bg-emerald-600/25'
                        : 'bg-surface-muted text-foreground border border-border-subtle hover:bg-surface-muted/80'
                    }
            disabled:opacity-50 disabled:cursor-not-allowed
            ${className}
          `}
            >
                {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : isSubscribed ? (
                    <BellRing className="w-4 h-4" aria-hidden="true" />
                ) : (
                    <Bell className="w-4 h-4" aria-hidden="true" />
                )}
                <span>
                    {isLoading
                        ? 'Processando...'
                        : isSubscribed
                            ? 'Notificações Ativadas'
                            : 'Ativar Notificações'
                    }
                </span>
            </button>
            {error && (
                <p className="text-xs text-destructive" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}

/**
 * Componente banner para solicitar ativação de notificações
 * Ideal para mostrar no dashboard ou após login
 */
export function NotificationBanner({
    onDismiss,
}: {
    onDismiss?: () => void;
}) {
    const { isSubscribed, isSupported, subscribe, isLoading } = usePushNotifications();

    // Não mostra se não suporta ou já está inscrito
    if (!isSupported || isSubscribed) {
        return null;
    }

    const handleEnable = async () => {
        await subscribe();
    };

    return (
        <div className="bg-gradient-to-r from-blue-600/20 to-purple-600/20 border border-blue-500/30 rounded-xl p-4">
            <div className="flex items-start gap-3">
                <Bell className="w-6 h-6 text-blue-400 flex-shrink-0 mt-0.5" />

                <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-white text-sm">
                        Ative as Notificações
                    </h3>
                    <p className="text-zinc-400 text-xs mt-1">
                        Receba alertas sobre novas mensagens, treinos e lembretes diretamente no seu dispositivo.
                    </p>

                    <div className="flex items-center gap-2 mt-3">
                        <button
                            onClick={handleEnable}
                            disabled={isLoading}
                            className="
                flex items-center gap-1.5 px-3 py-1.5 
                bg-blue-600 hover:bg-blue-700 
                text-white text-xs font-medium rounded-lg
                transition-colors duration-200
                disabled:opacity-50
              "
                        >
                            {isLoading ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                                <Bell className="w-3 h-3" />
                            )}
                            Ativar Agora
                        </button>

                        {onDismiss && (
                            <button
                                onClick={onDismiss}
                                className="px-3 py-1.5 text-zinc-400 hover:text-zinc-300 text-xs transition-colors"
                            >
                                Depois
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

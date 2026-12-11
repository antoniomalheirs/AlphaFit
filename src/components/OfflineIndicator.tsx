// src/components/OfflineIndicator.tsx
// Componente que mostra status de conexão e sincronização

"use client";

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Wifi, WifiOff, RefreshCw, Check, AlertCircle, Cloud, CloudOff } from 'lucide-react';
import { useOffline } from '@/hooks/useOffline';

export function OfflineIndicator() {
    const { isOnline, isSyncing, lastSyncTime, syncAll, syncStatus } = useOffline();
    const [showDetails, setShowDetails] = useState(false);
    const [justCameOnline, setJustCameOnline] = useState(false);
    const wasOfflineRef = useRef(!isOnline);

    // Efeito visual apenas quando transiciona de offline -> online
    useEffect(() => {
        if (!isOnline) {
            wasOfflineRef.current = true;
            return;
        }
        if (wasOfflineRef.current) {
            wasOfflineRef.current = false;
            const showTimer = setTimeout(() => setJustCameOnline(true), 0);
            const hideTimer = setTimeout(() => setJustCameOnline(false), 3000);
            return () => {
                clearTimeout(showTimer);
                clearTimeout(hideTimer);
            };
        }
    }, [isOnline]);

    // O banner global já comunica o estado offline; este indicador fica
    // reservado à confirmação breve de reconexão; o badge do cabeçalho
    // comunica a sincronização em andamento.
    if (!isOnline || !justCameOnline) {
        return null;
    }

    return (
        <AnimatePresence>
            <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="fixed top-16 left-1/2 -translate-x-1/2 z-50"
            >
                <button
                    type="button"
                    aria-expanded={showDetails}
                    aria-controls="offline-sync-details"
                    aria-label={isSyncing ? "Sincronização em andamento. Abrir detalhes" : "Conexão restabelecida. Abrir detalhes"}
                    className={`
            flex min-h-11 items-center gap-2 rounded-full px-4 py-2 shadow-lg
            transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
            ${isOnline
                            ? justCameOnline
                                ? 'bg-green-500/90 text-white'
                                : 'bg-blue-500/90 text-white'
                            : 'bg-red-500/90 text-white'
                        }
          `}
                    onClick={() => setShowDetails((visible) => !visible)}
                >
                    {isOnline ? (
                        isSyncing ? (
                            <>
                                <RefreshCw className="h-4 w-4 animate-spin" />
                                <span className="text-sm font-medium">Sincronizando...</span>
                            </>
                        ) : justCameOnline ? (
                            <>
                                <Check className="h-4 w-4" />
                                <span className="text-sm font-medium">Conectado!</span>
                            </>
                        ) : (
                            <>
                                <Wifi className="h-4 w-4" />
                                <span className="text-sm font-medium">Online</span>
                            </>
                        )
                    ) : (
                        <>
                            <WifiOff className="h-4 w-4" />
                            <span className="text-sm font-medium">Offline</span>
                        </>
                    )}
                </button>

                {/* Detalhes expandidos */}
                <AnimatePresence>
                    {showDetails && (
                        <motion.div
                            id="offline-sync-details"
                            role="region"
                            aria-label="Detalhes da sincronização offline"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-4 shadow-xl"
                        >
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="font-semibold text-foreground">Status da conexão</h3>
                                {isOnline && (
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            syncAll();
                                        }}
                                        disabled={isSyncing}
                                        className="inline-flex min-h-11 items-center gap-1 rounded-lg bg-primary px-3 py-2 text-xs text-white hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
                                    >
                                        <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
                                        Sync
                                    </button>
                                )}
                            </div>

                            {!isOnline && (
                                <div className="flex items-start gap-2 mb-3 p-2 bg-amber-500/10 rounded text-amber-600 dark:text-amber-400 text-sm">
                                    <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                                    <span>Você está offline. Dados podem estar desatualizados.</span>
                                </div>
                            )}

                            <div className="space-y-2 text-sm">
                                {syncStatus.map((s) => (
                                    <div key={s.id} className="flex items-center justify-between">
                                        <span className="text-muted-foreground capitalize">{s.table}</span>
                                        <span className="text-foreground">{s.count} itens</span>
                                    </div>
                                ))}

                                {lastSyncTime && (
                                    <div className="pt-2 border-t border-border text-xs text-muted-foreground">
                                        Última sync: {new Date(lastSyncTime).toLocaleString('pt-BR')}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </AnimatePresence>
    );
}

/**
 * Banner de aviso offline para páginas que precisam de internet
 */
export function OfflineBanner({ message = "Você está offline. Alguns recursos podem não funcionar." }: { message?: string }) {
    const { isOnline } = useOffline();

    if (isOnline) return null;

    return (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4 mb-4">
            <div className="flex items-center gap-3">
                <WifiOff className="h-5 w-5 text-amber-500 flex-shrink-0" />
                <div>
                    <p className="font-medium text-amber-600 dark:text-amber-400">Modo Offline</p>
                    <p className="text-sm text-muted-foreground">{message}</p>
                </div>
            </div>
        </div>
    );
}

/**
 * Banner global fixo no topo quando offline - para usar no layout
 */
export function GlobalOfflineBanner() {
    const { isOnline, isStorageAvailable, isSyncing, lastSyncTime, syncAll, preloadCriticalData } = useOffline();
    const hasPreloadedRef = useRef(false);

    // Preload critical data on mount (only once when online)
    useEffect(() => {
        if (isOnline && !hasPreloadedRef.current) {
            hasPreloadedRef.current = true;
            preloadCriticalData();
        }
    }, [isOnline, preloadCriticalData]);

    // Format last sync time
    const formatLastSync = (date: Date | null) => {
        if (!date) return null;
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        const hours = Math.floor(diff / 3600000);

        if (minutes < 1) return 'agora';
        if (minutes < 60) return `${minutes}min atrás`;
        if (hours < 24) return `${hours}h atrás`;
        return date.toLocaleDateString('pt-BR');
    };

    // If online, show nothing (sync status is in header badge instead)
    if (isOnline) return null;

    return (
        <motion.div
            initial={{ y: -50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -50, opacity: 0 }}
            className="fixed top-0 left-0 right-0 z-[100] bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-lg"
        >
            <div className="mx-auto flex max-w-[140rem] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:gap-4">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    <CloudOff className="h-5 w-5 flex-shrink-0" />
                    <div className="min-w-0">
                        <span className="font-medium">Modo Offline</span>
                        <span className="ml-2 text-sm text-white/80">
                            {isStorageAvailable
                                ? 'Dados salvos localmente'
                                : 'A sincronização offline requer HTTPS ou localhost neste navegador.'}
                            {lastSyncTime && ` • Último sync: ${formatLastSync(lastSyncTime)}`}
                        </span>
                    </div>
                </div>
                <button
                    onClick={syncAll}
                    disabled={isSyncing}
                    aria-label={isSyncing ? "Sincronização em andamento" : "Tentar sincronizar dados salvos"}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white/20 px-3 py-2 text-sm font-medium transition-colors hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-amber-700 disabled:opacity-50"
                >
                    <RefreshCw className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
                    {isSyncing ? 'Sincronizando...' : 'Tentar sincronizar'}
                </button>
            </div>
        </motion.div>
    );
}

/**
 * Badge compacto de status de sync para o header
 * Enhanced with pending count, failed indicator, and retry animations
 */
export function SyncStatusBadge() {
    const {
        isOnline,
        isSyncing,
        lastSyncTime,
        pendingMutations,
        failedMutations,
        lastSyncResult,
        syncAll,
        preloadCriticalData,
        processPendingMutations,
        retryFailedMutation,
        discardFailedMutation,
    } = useOffline();
    const [showTooltip, setShowTooltip] = useState(false);
    const [hasPreloaded, setHasPreloaded] = useState(false);
    const [showRetryAnimation, setShowRetryAnimation] = useState(false);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const tooltipRef = useRef<HTMLDivElement>(null);
    const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });

    // Preload on mount
    useEffect(() => {
        if (isOnline && !hasPreloaded) {
            const timer = setTimeout(() => {
                preloadCriticalData();
                setHasPreloaded(true);
            }, 2000);
            return () => clearTimeout(timer);
        }
    }, [isOnline, hasPreloaded, preloadCriticalData]);

    // Trigger retry animation on sync failure
    useEffect(() => {
        if (lastSyncResult && !lastSyncResult.success) {
            const showTimer = setTimeout(() => setShowRetryAnimation(true), 0);
            const timer = setTimeout(() => setShowRetryAnimation(false), 1000);
            return () => {
                clearTimeout(showTimer);
                clearTimeout(timer);
            };
        }
    }, [lastSyncResult]);

    const formatLastSync = (date: Date | null) => {
        if (!date) return 'Nunca';
        const now = new Date();
        const diff = now.getTime() - date.getTime();
        const minutes = Math.floor(diff / 60000);
        if (minutes < 1) return 'Agora';
        if (minutes < 60) return `${minutes}min`;
        const hours = Math.floor(diff / 3600000);
        if (hours < 24) return `${hours}h`;
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    };

    const hasPending = pendingMutations > 0;
    const hasFailed = failedMutations.length > 0;

    // Atualizar posição do tooltip quando aberto
    useEffect(() => {
        if (showTooltip && buttonRef.current) {
            const rect = buttonRef.current.getBoundingClientRect();
            const tooltipWidth = 240; // min-w-[240px]
            const buttonCenter = rect.left + (rect.width / 2);
            const tooltipLeft = Math.max(16, Math.min(buttonCenter - (tooltipWidth / 2), window.innerWidth - tooltipWidth - 16));

            setTooltipPosition({
                top: rect.bottom + 8,
                left: tooltipLeft,
            });
        }
    }, [showTooltip]);

    useEffect(() => {
        if (!showTooltip) return;

        const focusFrame = window.requestAnimationFrame(() => tooltipRef.current?.focus());
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setShowTooltip(false);
            buttonRef.current?.focus();
        };
        const closeOnOutsidePress = (event: PointerEvent) => {
            if (!(event.target instanceof Node)) return;
            if (buttonRef.current?.contains(event.target) || tooltipRef.current?.contains(event.target)) return;
            setShowTooltip(false);
        };

        document.addEventListener('keydown', closeOnEscape);
        document.addEventListener('pointerdown', closeOnOutsidePress);
        return () => {
            window.cancelAnimationFrame(focusFrame);
            document.removeEventListener('keydown', closeOnEscape);
            document.removeEventListener('pointerdown', closeOnOutsidePress);
        };
    }, [showTooltip]);

    // O banner global já comunica a desconexão. O badge só permanece offline
    // quando há alterações pendentes ou falhas que exigem atenção. Mantenha
    // esse retorno depois dos hooks para preservar a ordem entre renders.
    if (!isOnline && !hasPending && !hasFailed) return null;

    return (
        <div className="relative">
            <button
                ref={buttonRef}
                type="button"
                onClick={() => setShowTooltip((visible) => !visible)}
                aria-label={`Status de sincronização: ${isSyncing ? 'sincronizando' : hasFailed ? 'com falhas' : hasPending ? `${pendingMutations} alterações pendentes` : isOnline ? `online, última sincronização ${formatLastSync(lastSyncTime)}` : 'offline'}`}
                aria-expanded={showTooltip}
                aria-controls="sync-status-details"
                className={`
                    relative flex min-h-11 min-w-11 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
                    ${showRetryAnimation ? 'animate-shake' : ''}
                    ${hasFailed
                        ? 'bg-red-500/10 text-red-600 dark:text-red-400'
                        : isOnline
                            ? isSyncing
                                ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                : hasPending
                                    ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                    : 'bg-green-500/10 text-green-600 dark:text-green-400 hover:bg-green-500/20'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                    }
                `}
            >
                {/* Pending count badge */}
                {hasPending && !isSyncing && (
                    <span className="absolute -top-1 -right-1 h-4 w-4 flex items-center justify-center bg-amber-500 text-white text-[10px] font-bold rounded-full">
                        {pendingMutations > 9 ? '9+' : pendingMutations}
                    </span>
                )}
                {/* Failed indicator */}
                {hasFailed && !isSyncing && (
                    <span className="absolute -top-1 -right-1 h-4 w-4 flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full animate-pulse">
                        !
                    </span>
                )}

                {isSyncing ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : hasFailed ? (
                    <AlertCircle className="h-3.5 w-3.5" />
                ) : isOnline ? (
                    <Cloud className="h-3.5 w-3.5" />
                ) : (
                    <CloudOff className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                    {isSyncing ? 'Sync...' : hasFailed ? 'Falha' : isOnline ? formatLastSync(lastSyncTime) : 'Na fila'}
                </span>
            </button>

            {/* Tooltip - renderizado via Portal */}
            {typeof document !== 'undefined' && createPortal(
                <AnimatePresence>
                    {showTooltip && (
                        <motion.div
                            ref={tooltipRef}
                            id="sync-status-details"
                            role="dialog"
                            aria-label="Detalhes da sincronização"
                            tabIndex={-1}
                            initial={{ opacity: 0, y: -5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            style={{
                                position: 'fixed',
                                top: tooltipPosition.top,
                                left: tooltipPosition.left,
                            }}
                            className="z-[9999] w-[min(15rem,calc(100vw-2rem))] rounded-lg border border-border-subtle bg-surface p-3 shadow-2xl"
                        >
                            <div className="text-xs space-y-2">
                                {/* Status row */}
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Status:</span>
                                    <span className={isOnline ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}>
                                        {isOnline ? 'Online' : 'Offline'}
                                    </span>
                                </div>

                                {/* Last sync row */}
                                <div className="flex justify-between">
                                    <span className="text-muted-foreground">Último sync:</span>
                                    <span className="text-foreground">{formatLastSync(lastSyncTime)}</span>
                                </div>

                                {/* Pending mutations */}
                                {hasPending && (
                                    <div className="flex justify-between items-center">
                                        <span className="text-muted-foreground">Pendentes:</span>
                                        <span className="text-amber-600 dark:text-amber-400 font-medium">{pendingMutations}</span>
                                    </div>
                                )}

                                {/* Failed mutations */}
                                {hasFailed && (
                                    <div className="pt-2 border-t border-border-subtle space-y-2">
                                        <div className="flex justify-between items-center">
                                            <span className="text-red-600 dark:text-red-400 font-medium">Falhas:</span>
                                            <span className="text-red-600 dark:text-red-400">{failedMutations.length}</span>
                                        </div>

                                        {failedMutations.slice(0, 3).map((m) => (
                                            <div key={m.id} className="bg-red-500/5 rounded p-2 space-y-1">
                                                <div className="flex justify-between items-center">
                                                    <span className="text-foreground font-medium">{m.type.replace('_', ' ')}</span>
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            retryFailedMutation(m.id);
                                                        }}
                                                        className="flex-1 px-2 py-1 bg-primary/10 text-primary rounded hover:bg-primary/20 transition-colors"
                                                    >
                                                        <RefreshCw className="h-3 w-3 inline mr-1" />
                                                        Retry
                                                    </button>
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            discardFailedMutation(m.id);
                                                        }}
                                                        className="flex-1 px-2 py-1 bg-muted text-muted-foreground rounded hover:bg-muted/80 transition-colors"
                                                    >
                                                        Descartar
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Last sync result */}
                                {lastSyncResult && (
                                    <div className="pt-2 border-t border-border-subtle">
                                        <div className="flex justify-between items-center">
                                            <span className="text-muted-foreground">Resultado:</span>
                                            <span className={lastSyncResult.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}>
                                                {lastSyncResult.success ? '✓ Sucesso' : '✗ Falha'}
                                            </span>
                                        </div>
                                        {lastSyncResult.processed !== undefined && (
                                            <div className="text-muted-foreground mt-1">
                                                {lastSyncResult.processed} sync&apos;d, {lastSyncResult.failed || 0} falhas
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Sync button */}
                                {isOnline && !isSyncing && (
                                    <div className="pt-2 border-t border-border-subtle">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                if (hasPending) {
                                                    processPendingMutations();
                                                } else {
                                                    syncAll();
                                                }
                                            }}
                                            className="w-full px-2 py-1.5 bg-primary/10 text-primary rounded hover:bg-primary/20 transition-colors flex items-center justify-center gap-1"
                                        >
                                            <RefreshCw className="h-3 w-3" />
                                            {hasPending ? 'Sincronizar Pendentes' : 'Sincronizar Agora'}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </div>
    );
}


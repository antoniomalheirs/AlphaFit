// src/features/analytics/components/ClientHeatmapViewer.tsx
"use client";

import { useEffect, useState } from "react";
import { apiGet } from "@/lib/apiClient";
import type { HeatmapSnapshot } from "@/features/analytics/heatmapCalculator";
import HeatmapNew from "./HeatmapNew";
import { LoadingState, EmptyState } from "@/components/states/AsyncStates";
import { AlertCircle, Calendar, WifiOff } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOffline";
import { getOfflineClientHeatmap } from "@/lib/offlineStore";

type Props = {
    clientId: number;
    clientName: string;
};

const RANGE_OPTIONS = [
    { value: 7, label: "7 dias" },
    { value: 30, label: "30 dias" },
    { value: 90, label: "90 dias" },
    { value: 365, label: "1 ano" },
];

export default function ClientHeatmapViewer({ clientId, clientName }: Props) {
    const isOnline = useOnlineStatus();
    const [snapshot, setSnapshot] = useState<HeatmapSnapshot | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [range, setRange] = useState(30);
    const [retryCount, setRetryCount] = useState(0);

    useEffect(() => {
        let cancelled = false;

        async function loadHeatmap() {
            setLoading(true);
            setError(null);

            // If offline, try to load from IndexedDB first
            if (!isOnline) {
                try {
                    const cachedHeatmap = await getOfflineClientHeatmap(clientId);
                    if (cachedHeatmap && !cancelled) {
                        // Convert cached data to HeatmapSnapshot format (partial offline data)
                        const offlineSnapshot = {
                            volumes: cachedHeatmap.volumes,
                            maxCompleted: cachedHeatmap.maxCompleted,
                            totals: { tasks: 0, exercises: cachedHeatmap.totalExercises, planned: 0, completed: cachedHeatmap.maxCompleted },
                            dailyTotals: { day: "MONDAY" as const, planned: 0, completed: 0, percent: 0 },
                            empty: Object.keys(cachedHeatmap.volumes).length === 0,
                            scope: "CLIENT" as const,
                        } as unknown as HeatmapSnapshot;
                        setSnapshot(offlineSnapshot);
                        }
                } catch (e) {
                    console.warn('[ClientHeatmapViewer] Erro ao carregar heatmap offline:', e);
                }
                setLoading(false);
                return;
            }

            // Online: fetch from API
            try {
                const data = await apiGet<HeatmapSnapshot>(`/api/clients/${clientId}/heatmap?range=${range}`);
                if (!cancelled) {
                    setSnapshot(data);
                }
            } catch (err: unknown) {
                console.error("Erro ao carregar heatmap:", err);
                if (!cancelled) {
                    const msg = err instanceof Error ? err.message : "Erro ao carregar dados";
                    setError(msg);
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        void loadHeatmap();
        return () => {
            cancelled = true;
        };
    }, [clientId, range, isOnline, retryCount]);

    if (loading) {
        return <LoadingState message="Carregando heatmap..." className="py-16" />;
    }

    // Show offline message when offline and no cached data
    if (!isOnline && !snapshot) {
        return (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-center">
                <WifiOff className="mx-auto h-10 w-10 text-amber-500 mb-3" />
                <p className="text-amber-600 font-medium">Heatmap indisponível offline</p>
                <p className="text-amber-600/70 text-sm mt-1">O heatmap do cliente não está disponível para visualização offline.</p>
            </div>
        );
    }

    if (error) {
        return (
            <div role="alert" className="rounded-2xl border border-danger/30 bg-danger/10 p-6 text-center">
                <AlertCircle className="mx-auto h-10 w-10 text-danger mb-3" />
                <p className="text-danger font-medium">Não foi possível carregar o mapa corporal.</p>
                <p className="mt-1 text-sm text-muted-foreground">{error}</p>
                <button
                    type="button"
                    onClick={() => setRetryCount((count) => count + 1)}
                    className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl border border-danger/40 px-4 py-2 text-sm font-medium text-danger transition hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger focus-visible:ring-offset-2"
                >
                    Tentar novamente
                </button>
            </div>
        );
    }

    if (!snapshot) {
        return (
            <EmptyState
                title="Sem dados de heatmap"
                description="Não foi possível carregar os dados do heatmap."
                className="py-16"
            />
        );
    }

    return (
        <div className="space-y-6">
            {/* Range Selector */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    <span>Período de análise</span>
                </div>
                <div role="group" aria-label="Período do mapa corporal" className="flex flex-wrap gap-2">
                    {RANGE_OPTIONS.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            onClick={() => setRange(option.value)}
                            aria-pressed={range === option.value}
                            className={`
                inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2 text-sm font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2
                ${range === option.value
                                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25"
                                    : "bg-surface border border-border-subtle text-muted-foreground hover:bg-surface-muted hover:border-primary/40"
                                }
              `}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Heatmap */}
            <HeatmapNew
                dailyTotals={snapshot.dailyTotals}
                totals={snapshot.totals}
                volumes={snapshot.volumes}
                maxCompleted={snapshot.maxCompleted}
                empty={snapshot.empty}
                range={range}
                scopeLabel="treinos executados"
                subjectName={clientName}
            />
        </div>
    );
}

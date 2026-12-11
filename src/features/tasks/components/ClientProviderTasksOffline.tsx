// src/features/tasks/components/ClientProviderTasksOffline.tsx
// Client-side version that works offline using useMyTasks hook
"use client";

import { useSession } from "next-auth/react";
import { useMyTasks } from "@/features/tasks/useMyTasks";
import ClientProviderTasksClient from "./ClientProviderTasksClient";
import { LoadingState, ErrorState, EmptyState } from "@/components/states/AsyncStates";
import { normalizeTrainingType, type TrainingType } from "@/lib/trainingTypes";
import type { DayKey } from "@/features/tasks/types";
import StaleDataNotice from "@/components/StaleDataNotice";

type ProviderTask = {
    id: number;
    title: string;
    description: string | null;
    done: boolean;
    daysOfWeek?: DayKey[] | null;
    dailyDone?: Record<string, boolean> | null;
    trainingType?: TrainingType | null;
    feedbackSummary?: null;
};

/**
 * Client-side version of ClientProviderTasks that works offline.
 * Uses useMyTasks hook for data fetching instead of server-side Prisma query.
 */
export default function ClientProviderTasksOffline() {
    const { data: session, status } = useSession();
    const { tasks, hasData, loading, error, isOffline, isStale, refresh } = useMyTasks();

    // Show loading while session is loading - BUT NOT when offline
    // When offline, session might never load, so we should proceed with offline data
    if (status === "loading" && !isOffline) {
        return <LoadingState message="Carregando sessão..." />;
    }

    // When online, require session. When offline, proceed anyway with cached data.
    if (!session?.user && !isOffline) {
        return null;
    }

    // For CLIENT role, the clientId is derived from their first task or we use 0
    // The actual clientId is not critical for display - the tasks are already filtered for this user
    const clientId = tasks.length > 0 ? tasks[0].clientId : 0;

    // Transform tasks to the format expected by ClientProviderTasksClient
    const transformedTasks: ProviderTask[] = tasks.map(t => ({
        id: t.id,
        title: t.title,
        description: t.description ?? null,
        done: t.done ?? false,
        daysOfWeek: Array.isArray(t.daysOfWeek) ? t.daysOfWeek as DayKey[] : [],
        dailyDone: t.dailyDone ?? null,
        trainingType: normalizeTrainingType(t.trainingType) as TrainingType | null,
        feedbackSummary: null, // Not available offline
    }));

    if (loading) {
        return <LoadingState message="Carregando seus treinos..." />;
    }

    if (error && !hasData) {
        return (
            <ErrorState
                title="Erro ao carregar treinos"
                description={error instanceof Error ? error.message : "Os treinos não estão disponíveis no momento."}
                onRetry={() => void refresh()}
            />
        );
    }

    if (transformedTasks.length === 0 && !loading) {
        return (
            <EmptyState
                title="Nenhum treino encontrado"
                description={isOffline
                    ? "Você está offline. Os treinos serão exibidos quando houver dados em cache."
                    : "Seu treinador ainda não criou treinos para você."
                }
            />
        );
    }

    return (
        <>
            {isStale && <StaleDataNotice className="mb-4" />}
            <ClientProviderTasksClient
                initialTasks={transformedTasks}
                clientId={clientId}
            />
        </>
    );
}

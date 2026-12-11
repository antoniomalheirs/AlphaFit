// src/features/tasks/sessionsApi.ts
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/apiClient";
import type { TrainingSession, CreateSessionPayload, UpdateSessionPayload, CalendarFilters } from "@/features/tasks/types";

/**
 * Lista sessões de treino (para calendário)
 */
export async function listSessions(filters: CalendarFilters): Promise<TrainingSession[]> {
    const url = new URL("/api/training-sessions", window.location.origin);
    url.searchParams.set("startDate", filters.startDate);
    url.searchParams.set("endDate", filters.endDate);
    if (filters.clientId) {
        url.searchParams.set("clientId", String(filters.clientId));
    }
    if (filters.status && filters.status.length > 0) {
        filters.status.forEach((s) => url.searchParams.append("status", s));
    }

    const data = await apiGet<TrainingSession[]>(url.toString());
    return Array.isArray(data) ? data : [];
}

/**
 * Busca uma sessão específica
 */
export async function getSession(id: number): Promise<TrainingSession> {
    return apiGet<TrainingSession>(`/api/training-sessions/${id}`);
}

/**
 * Cria uma nova sessão de treino
 */
export async function createSession(payload: CreateSessionPayload): Promise<TrainingSession> {
    return apiPost<TrainingSession>("/api/training-sessions", payload);
}

/**
 * Atualiza uma sessão de treino
 */
export async function updateSession(id: number, payload: UpdateSessionPayload): Promise<TrainingSession> {
    return apiPut<TrainingSession>(`/api/training-sessions/${id}`, payload);
}

/**
 * Marca uma sessão como concluída
 */
export async function completeSession(
    id: number,
    data?: { durationMinutes?: number; notes?: string }
): Promise<TrainingSession & { gamification?: Record<string, unknown> }> {
    return apiPut<TrainingSession>(`/api/training-sessions/${id}?action=complete`, data || {});
}

/**
 * Exclui uma sessão de treino
 */
export async function deleteSession(id: number): Promise<void> {
    await apiDelete(`/api/training-sessions/${id}`);
}

/**
 * Busca dados do calendário (sessões agrupadas por dia)
 */
export type CalendarData = {
    days: Array<{
        date: string;
        sessions: Array<{
            id: number;
            scheduledAt: string;
            status: string;
            clientTaskId: number;
            taskTitle: string;
            trainingType: string;
            clientName?: string;
            durationMinutes: number | null;
        }>;
        totalSessions: number;
        completedCount: number;
        scheduledCount: number;
    }>;
    summary: {
        total: number;
        completed: number;
        scheduled: number;
        skipped: number;
        period: {
            start: string;
            end: string;
        };
    };
};

export async function getCalendarData(filters: CalendarFilters): Promise<CalendarData> {
    const url = new URL("/api/calendar", window.location.origin);
    url.searchParams.set("startDate", filters.startDate);
    url.searchParams.set("endDate", filters.endDate);
    if (filters.clientId) {
        url.searchParams.set("clientId", String(filters.clientId));
    }

    return apiGet<CalendarData>(url.toString());
}

/**
 * Gera sessões de treino automaticamente baseado nas ClientTasks
 */
export type GenerateSessionsPayload = {
    weeksAhead?: number;
    clientId?: number;
    taskId?: number;
    defaultTime?: string;
    excludeDates?: string[];
};

export type GenerateSessionsResult = {
    message: string;
    generated: number;
    tasksProcessed: number;
    weeksAhead: number;
    period: {
        start: string;
        end: string;
    };
};

export async function generateSessions(
    payload?: GenerateSessionsPayload
): Promise<GenerateSessionsResult> {
    return apiPost<GenerateSessionsResult>("/api/training-sessions/generate", payload || {});
}

/**
 * Preview de sessões (dry-run sem criar)
 */
export type PreviewSession = {
    clientTaskId: number;
    scheduledAt: string;
    taskTitle?: string;
    trainingType?: string;
    clientName?: string;
    dateISO?: string;
    alreadyExists?: boolean;
};

export type PreviewSessionsResult = {
    preview: true;
    sessions: PreviewSession[];
    count: number;
    newCount: number;
    existingCount: number;
    period: {
        start: string;
        end: string;
    };
};

export async function previewSessions(
    payload?: Omit<GenerateSessionsPayload, 'excludeDates'>
): Promise<PreviewSessionsResult> {
    return apiPost<PreviewSessionsResult>("/api/training-sessions/generate", {
        ...payload,
        preview: true,
    });
}

/**
 * Sincronização de sessões com dias de treino
 */
export type SyncPreviewResult = {
    preview: true;
    taskId: number;
    taskTitle: string;
    clientName?: string;
    futureSessions: number;
    toCancel: number;
    toKeep: number;
    cancelDetails: Array<{ id: number; date: string }>;
};

export type SyncConfirmResult = {
    message: string;
    cancelled: number;
    kept: number;
};

export async function syncSessionsPreview(
    taskId: number,
    newDaysOfWeek: string[]
): Promise<SyncPreviewResult> {
    return apiPost<SyncPreviewResult>("/api/training-sessions/sync", {
        taskId,
        action: "preview",
        newDaysOfWeek,
    });
}

export async function syncSessionsConfirm(
    taskId: number,
    newDaysOfWeek: string[]
): Promise<SyncConfirmResult> {
    return apiPost<SyncConfirmResult>("/api/training-sessions/sync", {
        taskId,
        action: "confirm",
        newDaysOfWeek,
    });
}



import { isDexieCryptoReady, encryptForDexie, decryptFromDexie } from '../dexieCrypto';
import { getOfflineDB, isOfflineStorageAvailable, ensureCryptoRestored, updateSyncStatus } from './db';
import type { OfflineTask, OfflineTaskExercise, OfflineCalendarDay } from './types';
import { getExerciseSetCount, normalizePyramidConfig } from '../exerciseSetCount';
import { getQueuedMutationTargetIds } from './mutationQueue';

export async function syncTasksToOffline(
    tasks: unknown[],
    options: { replaceAll?: boolean } = {},
): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar tarefas');
        return;
    }
    if ((!tasks || tasks.length === 0) && !options.replaceAll) return;
    if (!tasks) tasks = [];

    const db = getOfflineDB();
    const now = new Date();

    const offlineTasks = await Promise.all(
        (tasks as Array<OfflineTask & { createdAt?: string | Date; done?: boolean }>).map(async (t) => {
            const rawDate = t.date || t.createdAt;
            const dateStr = rawDate
                ? (typeof rawDate === 'string' ? rawDate : new Date(rawDate).toISOString())
                : new Date().toISOString();
            const task: OfflineTask = {
                id: t.id,
                title: t.title || 'Sem título',
                description: t.description || null,
                trainingType: t.trainingType || 'OUTROS',
                clientId: t.clientId,
                ownerId: t.ownerId || '',
                date: dateStr,
                completed: t.done ?? t.completed ?? false,
                daysOfWeek: Array.isArray(t.daysOfWeek) ? t.daysOfWeek : null,
                dailyDone: t.dailyDone && typeof t.dailyDone === 'object' ? t.dailyDone : null,
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(task);
                return { ...encrypted, id: t.id } as OfflineTask;
            }
            return task;
        })
    );

    const pendingTaskIds = options.replaceAll
        ? await getQueuedMutationTargetIds('TASK_DAY_DONE')
        : new Set<number>();
    const pendingExerciseIds = options.replaceAll
        ? await getQueuedMutationTargetIds('SETS_PROGRESS')
        : new Set<number>();

    try {
        await db.transaction('rw', db.tasks, db.taskExercises, db.syncStatus, async () => {
            let rows = offlineTasks;
            if (options.replaceAll) {
                const queuedExercises = pendingExerciseIds.size > 0
                    ? await db.taskExercises.where('id').anyOf([...pendingExerciseIds]).toArray()
                    : [];
                const taskIdsToKeep = new Set([
                    ...pendingTaskIds,
                    ...queuedExercises.map((exercise) => exercise.clientTaskId),
                ]);
                const existingTasks = taskIdsToKeep.size > 0
                    ? await db.tasks.where('id').anyOf([...taskIdsToKeep]).toArray()
                    : [];
                const merged = new Map<number, OfflineTask>();
                for (const task of offlineTasks) merged.set(task.id, task);
                for (const task of existingTasks) merged.set(task.id, task);
                rows = [...merged.values()];
                await db.tasks.clear();
            }
            await db.tasks.bulkPut(rows);
            await updateSyncStatus(db, 'tasks', 'tasks', rows.length, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Tarefas salvas com criptografia 100%');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar tarefas:', err);
        throw err;
    }
}

export async function getOfflineTasks(): Promise<OfflineTask[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const rawTasks = await db.tasks.toArray();

    if (isDexieCryptoReady()) {
        return Promise.all(rawTasks.map(t => decryptFromDexie<OfflineTask>(t)));
    }
    return rawTasks;
}

export async function syncTaskExercisesToOffline(
    exercises: unknown[],
    options: { replaceAll?: boolean } = {},
): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar exercícios de tarefas');
        return;
    }
    if ((!exercises || exercises.length === 0) && !options.replaceAll) return;
    if (!exercises) exercises = [];

    const db = getOfflineDB();
    const now = new Date();

    const offlineTaskExercises = (await Promise.all(
        (exercises as Array<OfflineTaskExercise & { template?: { name?: string }; exercise?: { name?: string } }>).map(async (e) => {
            const slots = getExerciseSetCount(e.exerciseType, e.exerciseTypeConfig, e.sets);
            if (slots === null) return null;
            const exerciseTypeConfig = e.exerciseType === 'PYRAMID'
                ? normalizePyramidConfig(e.exerciseTypeConfig)
                : e.exerciseTypeConfig ?? null;
            if (e.exerciseType === 'PYRAMID' && !exerciseTypeConfig) return null;
            const safeProgress = e.setsProgress && typeof e.setsProgress === 'object'
                ? Object.fromEntries(Object.entries(e.setsProgress).map(([key, progress]) => [
                    key,
                    Array.from({ length: slots }, (_, index) => Array.isArray(progress) && progress[index] === true),
                ]))
                : null;
            const taskExercise: OfflineTaskExercise = {
                id: e.id,
                clientTaskId: Number(e.clientTaskId),
                exerciseTemplateId: e.exerciseTemplateId ?? null,
                customName: e.customName || e.template?.name || e.exercise?.name || 'Exercício',
                customDescription: e.customDescription ?? null,
                sets: e.sets ?? 0,
                repsMin: e.repsMin ?? 0,
                repsMax: e.repsMax ?? 0,
                restSeconds: e.restSeconds ?? null,
                tempo: e.tempo ?? null,
                loadSuggestion: e.loadSuggestion ?? null,
                order: e.order ?? 0,
                exerciseType: e.exerciseType ?? null,
                exerciseTypeConfig,
                supersetGroupId: e.supersetGroupId ?? null,
                supersetOrder: e.supersetOrder ?? null,
                setsProgress: safeProgress,
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(taskExercise);
                return { ...encrypted, id: e.id, clientTaskId: Number(e.clientTaskId) } as OfflineTaskExercise;
            }
            return taskExercise;
        })
    )).filter((exercise): exercise is OfflineTaskExercise => exercise !== null);

    const pendingExerciseIds = options.replaceAll
        ? await getQueuedMutationTargetIds('SETS_PROGRESS')
        : new Set<number>();

    try {
        await db.transaction('rw', db.taskExercises, db.syncStatus, async () => {
            let rows = offlineTaskExercises;
            if (options.replaceAll) {
                const existing = pendingExerciseIds.size > 0
                    ? await db.taskExercises.where('id').anyOf([...pendingExerciseIds]).toArray()
                    : [];
                const merged = new Map<number, OfflineTaskExercise>();
                for (const exercise of offlineTaskExercises) merged.set(exercise.id, exercise);
                for (const exercise of existing) merged.set(exercise.id, exercise);
                rows = [...merged.values()];
                await db.taskExercises.clear();
            }
            await db.taskExercises.bulkPut(rows);
            await updateSyncStatus(db, 'taskExercises', 'taskExercises', rows.length, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Exercícios de tarefas salvos com criptografia 100%');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar exercícios de tarefas:', err);
        throw err;
    }
}

export async function getOfflineTaskExercises(taskId?: number): Promise<OfflineTaskExercise[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const id = Number(taskId);

    console.log(`[OfflineDebug] Buscando exercícios para taskId=${id} (raw=${taskId})`);

    let result: OfflineTaskExercise[] = [];

    if (!isNaN(id) && id > 0) {
        result = await db.taskExercises.filter(e => Number(e.clientTaskId) === id).toArray();
        console.log(`[OfflineDebug] Encontrados ${result.length} exercícios via filter()`);
    } else if (typeof taskId === 'undefined') {
        result = await db.taskExercises.toArray();
    }

    const decrypted = isDexieCryptoReady()
        ? await Promise.all(result.map(e => decryptFromDexie<OfflineTaskExercise>(e)))
        : result;

    return decrypted.flatMap((exercise) => {
        const slots = getExerciseSetCount(exercise.exerciseType, exercise.exerciseTypeConfig, exercise.sets);
        if (slots === null) return [];
        const exerciseTypeConfig = exercise.exerciseType === 'PYRAMID'
            ? normalizePyramidConfig(exercise.exerciseTypeConfig)
            : exercise.exerciseTypeConfig;
        if (exercise.exerciseType === 'PYRAMID' && !exerciseTypeConfig) return [];
        const setsProgress = exercise.setsProgress && typeof exercise.setsProgress === 'object'
            ? Object.fromEntries(Object.entries(exercise.setsProgress).map(([key, progress]) => [
                key,
                Array.from({ length: slots }, (_, index) => Array.isArray(progress) && progress[index] === true),
            ]))
            : null;
        return [{ ...exercise, exerciseTypeConfig, setsProgress }];
    });
}

export async function syncCalendarToOffline(days: Array<{
    date: string;
    sessions: Array<{
        id: number;
        scheduledAt: string;
        status: string;
        clientTaskId: number;
        taskTitle: string;
        trainingType: string;
        clientName?: string;
        clientId?: number;
        durationMinutes: number | null;
        notes?: string | null;
        exercises?: Array<{ id: number; name: string; sets: number; reps: string; templateName?: string }>;
    }>;
    totalSessions: number;
    completedCount: number;
    scheduledCount: number;
}>): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar calendário');
        return;
    }
    if (!days || days.length === 0) return;

    const db = getOfflineDB();
    const now = new Date();

    const offlineCalendarDays = await Promise.all(
        days.map(async (day) => {
            const calendarDay: OfflineCalendarDay = {
                id: day.date,
                date: day.date,
                sessions: day.sessions.map(s => ({
                    id: s.id,
                    scheduledAt: s.scheduledAt,
                    status: s.status,
                    clientTaskId: s.clientTaskId,
                    taskTitle: s.taskTitle,
                    trainingType: s.trainingType,
                    clientName: s.clientName ?? null,
                    clientId: (s as typeof s & { clientId?: number }).clientId,
                    durationMinutes: s.durationMinutes,
                    notes: s.notes ?? null,
                    exercises: (s.exercises || []).map(ex => ({
                        id: ex.id,
                        name: ex.name,
                        sets: ex.sets,
                        reps: ex.reps,
                        templateName: ex.templateName,
                    })),
                })),
                totalSessions: day.totalSessions,
                completedCount: day.completedCount,
                scheduledCount: day.scheduledCount,
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(calendarDay);
                return { ...encrypted, id: day.date, date: day.date } as OfflineCalendarDay;
            }
            return calendarDay;
        })
    );

    try {
        await db.transaction('rw', db.calendarDays, db.syncStatus, async () => {
            await db.calendarDays.bulkPut(offlineCalendarDays);
            await updateSyncStatus(db, 'calendarDays', 'calendarDays', offlineCalendarDays.length, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Calendário salvo com criptografia 100%');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar calendário:', err);
        throw err;
    }
}

export async function getOfflineCalendarDays(startDate?: string, endDate?: string): Promise<OfflineCalendarDay[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    let rawDays: OfflineCalendarDay[];

    if (startDate && endDate) {
        rawDays = await db.calendarDays.where('date').between(startDate, endDate, true, true).toArray();
    } else if (startDate) {
        rawDays = await db.calendarDays.where('date').aboveOrEqual(startDate).toArray();
    } else {
        rawDays = await db.calendarDays.toArray();
    }

    if (isDexieCryptoReady()) {
        return Promise.all(rawDays.map(d => decryptFromDexie<OfflineCalendarDay>(d)));
    }
    return rawDays;
}

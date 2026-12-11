import Dexie, { type Table } from 'dexie';
import {
    isDexieCryptoReady,
    encryptForStorage,
    decryptFromStorage,
    restoreDexieCrypto,
    initDexieCrypto,
    isEncryptedStorageValue,
} from '../dexieCrypto';
import type {
    OfflineClient,
    OfflineExercise,
    OfflineTask,
    OfflineAssessment,
    OfflineUser,
    OfflineTodo,
    OfflineFeedbackThread,
    OfflineTaskExercise,
    OfflineClientHeatmap,
    OfflineFeedbackMessage,
    OfflineAchievements,
    OfflineLeaderboard,
    OfflineMutation,
    SyncStatus,
    OfflineCalendarDay,
} from './types';

export class AlphaFitOfflineDB extends Dexie {
    clients!: Table<OfflineClient, number>;
    exercises!: Table<OfflineExercise, number>;
    tasks!: Table<OfflineTask, number>;
    assessments!: Table<OfflineAssessment, number>;
    user!: Table<OfflineUser, string>;
    todos!: Table<OfflineTodo, number>;
    feedbackThreads!: Table<OfflineFeedbackThread, number>;
    taskExercises!: Table<OfflineTaskExercise, number>;
    clientHeatmaps!: Table<OfflineClientHeatmap, number>;
    feedbackMessages!: Table<OfflineFeedbackMessage, number>;
    achievements!: Table<OfflineAchievements, string>;
    leaderboard!: Table<OfflineLeaderboard, string>;
    mutationQueue!: Table<OfflineMutation, string>;
    syncStatus!: Table<SyncStatus, string>;
    calendarDays!: Table<OfflineCalendarDay, string>;

    constructor() {
        super('AlphaFitOfflineDB');

        // Versão 10: Added calendarDays for Calendar offline support
        this.version(10).stores({
            clients: 'id, ownerId, name, active, syncedAt',
            exercises: 'id, ownerId, name, muscleGroup, syncedAt',
            tasks: 'id, clientId, ownerId, date, completed, syncedAt',
            assessments: 'id, clientId, providerId, assessmentDate, syncedAt',
            user: 'id, email, role, syncedAt',
            todos: 'id, userId, done, syncedAt',
            feedbackThreads: 'id, clientId, providerId, syncedAt',
            taskExercises: 'id, clientTaskId, order, syncedAt',
            clientHeatmaps: 'clientId, syncedAt',
            feedbackMessages: 'id, threadId, createdAt, syncedAt',
            achievements: 'id, syncedAt',
            leaderboard: 'id, syncedAt',
            mutationQueue: 'id, type, status, createdAt',
            syncStatus: 'id, table, lastSynced',
            calendarDays: 'id, date, syncedAt',
        });

        // Guard every domain write, including bulkPut and direct table updates.
        // Indexed fields remain visible, while payload fields must stay encrypted.
        const protectedStores = new Set([
            'clients', 'exercises', 'tasks', 'assessments', 'user', 'todos',
            'feedbackThreads', 'taskExercises', 'clientHeatmaps', 'feedbackMessages',
            'achievements', 'leaderboard', 'mutationQueue', 'calendarDays',
        ]);
        for (const table of this.tables) {
            if (!protectedStores.has(table.name)) continue;
            table.hook('creating').subscribe((_key, value) => {
                assertEncryptedOfflineRecord(table.name, value);
            });
            table.hook('updating').subscribe((changes, _key, value) => {
                assertEncryptedOfflineRecord(table.name, { ...value, ...changes });
            });
        }
    }
}

function assertEncryptedOfflineRecord(store: string, value: unknown): void {
    if (!value || typeof value !== 'object') {
        throw new Error(`Refusing to store invalid offline data in ${store}`);
    }
    const record = value as { __encryptedData?: unknown; __encryptedFields?: unknown };
    if (!isEncryptedStorageValue(record.__encryptedData) && !isEncryptedStorageValue(record.__encryptedFields)) {
        throw new Error(`Refusing to store plaintext offline data in ${store}`);
    }
}

let db: AlphaFitOfflineDB | null = null;
let offlineDataSyncLocked = false;

export function tryAcquireOfflineDataSyncLock(): boolean {
    if (offlineDataSyncLocked) return false;
    offlineDataSyncLocked = true;
    return true;
}

export function releaseOfflineDataSyncLock(): void {
    offlineDataSyncLocked = false;
}

export function isOfflineDataSyncLocked(): boolean {
    return offlineDataSyncLocked;
}

export function getOfflineDB(): AlphaFitOfflineDB {
    if (!db) {
        db = new AlphaFitOfflineDB();
    }
    return db;
}

export function isOfflineStorageAvailable(): boolean {
    try {
        return typeof window !== 'undefined'
            && 'indexedDB' in window
            && window.isSecureContext
            && Boolean(window.crypto?.subtle);
    } catch {
        return false;
    }
}

const offlineIndexFields: Record<string, string[]> = {
    clients: ['id'],
    exercises: ['id'],
    tasks: ['id'],
    assessments: ['id', 'clientId'],
    user: ['id'],
    todos: ['id'],
    feedbackThreads: ['id'],
    taskExercises: ['id', 'clientTaskId'],
    clientHeatmaps: ['clientId'],
    feedbackMessages: ['id', 'threadId'],
    achievements: ['id'],
    leaderboard: ['id'],
    mutationQueue: ['id', 'type', 'status', 'retryCount', 'maxRetries', 'createdAt'],
    calendarDays: ['id', 'date'],
};

async function migratePlaintextOfflineRows(): Promise<void> {
    const database = getOfflineDB();
    for (const table of database.tables) {
        const indexFields = offlineIndexFields[table.name];
        if (!indexFields) continue;

        const rows = await table.toArray();
        const migratedRows: Record<string, unknown>[] = [];
        for (const row of rows) {
            const record = row as Record<string, unknown>;
            const encryptedValue = record.__encryptedData ?? record.__encryptedFields;
            if (isEncryptedStorageValue(encryptedValue)) continue;

            let payload: Record<string, unknown> = { ...record };
            if (typeof record.__encryptedData === 'string') {
                try {
                    const envelope = JSON.parse(record.__encryptedData);
                    if (envelope?.__plain === true && envelope.data && typeof envelope.data === 'object') {
                        payload = { ...record, ...(envelope.data as Record<string, unknown>) };
                    } else if (!envelope?.__encrypted && !envelope?.__plain && envelope && typeof envelope === 'object') {
                        payload = envelope as Record<string, unknown>;
                    }
                } catch {
                    // The original indexed row remains the best available payload.
                }
            }
            delete payload.__encryptedData;
            delete payload.__encryptedFields;

            const encryptedData = await encryptForStorage(payload);
            const migrated: Record<string, unknown> = {
                syncedAt: record.syncedAt ?? new Date(),
                __encryptedData: encryptedData,
            };
            for (const field of indexFields) {
                if (record[field] !== undefined) migrated[field] = record[field];
            }
            migratedRows.push(migrated);
        }

        if (migratedRows.length) await table.bulkPut(migratedRows);
    }
}

export async function ensureCryptoRestored(userId?: string): Promise<void> {
    if (!isDexieCryptoReady()) {
        let restored = false;
        try {
            restored = await restoreDexieCrypto(userId);
        } catch (error) {
            console.error('[Offline] Failed to restore encryption key:', error);
        }
        if (!restored && userId) await initDexieCrypto(userId);
    }

    if (!isDexieCryptoReady()) {
        throw new Error('Offline encryption key is unavailable; offline cache is locked');
    }

    // Migrate old plaintext and development fallback rows in place, preserving
    // their indexed keys and pending offline mutations.
    await migratePlaintextOfflineRows();
}

export async function updateSyncStatus(
    database: AlphaFitOfflineDB,
    id: string,
    table: string,
    count: number,
    lastSynced: Date
): Promise<void> {
    const status: SyncStatus = { id, table, lastSynced, count };
    let statusToStore = status;

    if (isDexieCryptoReady()) {
        const encryptedData = await encryptForStorage(status);
        statusToStore = { id, __encryptedData: encryptedData } as unknown as SyncStatus;
    }

    await database.syncStatus.put(statusToStore);
}

export async function getSyncStatus(): Promise<SyncStatus[]> {
    if (!isOfflineStorageAvailable()) return [];

    await ensureCryptoRestored();

    const database = getOfflineDB();
    const rawStatus = await database.syncStatus.toArray();

    if (isDexieCryptoReady()) {
        return Promise.all(
            rawStatus.map(async (s) => {
                if (s.__encryptedData) {
                    return decryptFromStorage<SyncStatus>(s.__encryptedData);
                }
                return s;
            })
        );
    }
    return rawStatus;
}

export async function clearAllOfflineData(): Promise<void> {
    if (!isOfflineStorageAvailable()) return;

    const database = getOfflineDB();

    try {
        await database.transaction('rw', [
            database.user,
            database.clients,
            database.exercises,
            database.tasks,
            database.assessments,
            database.todos,
            database.feedbackThreads,
            database.taskExercises,
            database.clientHeatmaps,
            database.feedbackMessages,
            database.calendarDays,
            database.achievements,
            database.leaderboard,
            database.mutationQueue,
            database.syncStatus,
        ], async () => {
            await database.user.clear();
            await database.clients.clear();
            await database.exercises.clear();
            await database.tasks.clear();
            await database.assessments.clear();
            await database.todos.clear();
            await database.feedbackThreads.clear();
            await database.taskExercises.clear();
            await database.clientHeatmaps.clear();
            await database.feedbackMessages.clear();
            await database.calendarDays.clear();
            await database.achievements.clear();
            await database.leaderboard.clear();
            await database.mutationQueue.clear();
            await database.syncStatus.clear();
        });
        console.log('[Offline] 🗑️ Todos os dados offline foram limpos');
    } catch (err) {
        console.error('[Offline] ❌ Erro ao limpar dados offline:', err);
        throw err;
    }
}

export async function clearOfflineData(): Promise<void> {
    if (!isOfflineStorageAvailable()) return;
    const database = getOfflineDB();
    await Promise.all([
        database.clients.clear(),
        database.exercises.clear(),
        database.tasks.clear(),
        database.assessments.clear(),
        database.user.clear(),
        database.todos.clear(),
        database.feedbackThreads.clear(),
        database.taskExercises.clear(),
        database.clientHeatmaps.clear(),
        database.feedbackMessages.clear(),
        database.calendarDays.clear(),
        database.achievements.clear(),
        database.leaderboard.clear(),
        database.mutationQueue.clear(),
        database.syncStatus.clear(),
    ]);
}

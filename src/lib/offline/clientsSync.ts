import { isDexieCryptoReady, encryptForDexie, decryptFromDexie } from '../dexieCrypto';
import { getOfflineDB, isOfflineStorageAvailable, ensureCryptoRestored, updateSyncStatus } from './db';
import type { OfflineClient, OfflineExercise, OfflineAssessment } from './types';

export async function syncClientsToOffline(
    clients: unknown[],
    options: { replaceAll?: boolean } = {},
): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar clientes');
        return;
    }
    if (!clients || clients.length === 0) {
        if (options.replaceAll) {
            const db = getOfflineDB();
            const now = new Date();
            await db.transaction('rw', db.clients, db.syncStatus, async () => {
                await db.clients.clear();
                await updateSyncStatus(db, 'clients', 'clients', 0, now);
            });
        }
        return;
    }

    const db = getOfflineDB();
    const now = new Date();

    const offlineClients = await Promise.all(
        (clients as OfflineClient[]).map(async (c) => {
            const client: OfflineClient = {
                id: c.id,
                name: c.name || 'Sem nome',
                email: c.email || null,
                phone: c.phone || null,
                notes: c.notes || null,
                avatarUrl: c.avatarUrl || null,
                active: c.active ?? true,
                ownerId: c.ownerId || '',
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(client);
                return { ...encrypted, id: c.id } as OfflineClient;
            }
            return client;
        })
    );

    try {
        await db.transaction('rw', db.clients, db.syncStatus, async () => {
            if (options.replaceAll) await db.clients.clear();
            await db.clients.bulkPut(offlineClients);
            await updateSyncStatus(db, 'clients', 'clients', offlineClients.length, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Clientes salvos com criptografia 100%');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar clientes:', err);
        throw err;
    }
}

export async function getOfflineClients(): Promise<OfflineClient[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const rawClients = await db.clients.toArray();

    if (isDexieCryptoReady()) {
        return Promise.all(rawClients.map(c => decryptFromDexie<OfflineClient>(c)));
    }
    return rawClients;
}

export async function syncExercisesToOffline(
    exercises: unknown[],
    options: { replaceAll?: boolean } = {},
): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar exercícios');
        return;
    }
    if (!exercises || exercises.length === 0) {
        if (options.replaceAll) {
            const db = getOfflineDB();
            const now = new Date();
            await db.transaction('rw', db.exercises, db.syncStatus, async () => {
                await db.exercises.clear();
                await updateSyncStatus(db, 'exercises', 'exercises', 0, now);
            });
        }
        return;
    }

    const db = getOfflineDB();
    const now = new Date();

    const offlineExercises = await Promise.all(
        (exercises as Array<OfflineExercise & { primaryMuscle?: string; description?: string | null }>).map(async (e) => {
            const exercise: OfflineExercise = {
                id: e.id,
                name: e.name || 'Sem nome',
                muscleGroup: e.primaryMuscle || e.muscleGroup || 'OUTROS',
                exerciseType: e.exerciseType || 'STRENGTH',
                equipment: e.equipment || null,
                notes: e.notes || e.description || null,
                ownerId: e.ownerId || '',
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(exercise);
                return { ...encrypted, id: e.id } as OfflineExercise;
            }
            return exercise;
        })
    );

    try {
        await db.transaction('rw', db.exercises, db.syncStatus, async () => {
            if (options.replaceAll) await db.exercises.clear();
            await db.exercises.bulkPut(offlineExercises);
            await updateSyncStatus(db, 'exercises', 'exercises', offlineExercises.length, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Exercícios salvos com criptografia 100%');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar exercícios:', err);
        throw err;
    }
}

export async function getOfflineExercises(): Promise<OfflineExercise[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const rawExercises = await db.exercises.toArray();

    if (isDexieCryptoReady()) {
        return Promise.all(rawExercises.map(e => decryptFromDexie<OfflineExercise>(e)));
    }
    return rawExercises;
}

export async function syncAssessmentsToOffline(
    assessments: unknown[],
    options: { replaceClientIds?: number[]; replaceAll?: boolean; totalCount?: number } = {},
): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar avaliações');
        return;
    }
    const replaceClientIds = [...new Set(options.replaceClientIds ?? [])]
        .filter(id => Number.isSafeInteger(id) && id > 0);
    if ((!assessments || assessments.length === 0) && replaceClientIds.length === 0 && !options.replaceAll) return;

    const db = getOfflineDB();
    const now = new Date();

    const offlineAssessments = await Promise.all(
        (assessments as Array<OfflineAssessment & { createdAt?: string }>).map(async (a) => {
            const assessment: OfflineAssessment = {
                id: a.id,
                clientId: a.clientId,
                providerId: a.providerId || '',
                assessmentDate: a.assessmentDate || a.createdAt,
                weightKg: a.weightKg ?? null,
                heightCm: a.heightCm ?? null,
                bodyFatPct: a.bodyFatPct ?? null,
                bmi: a.bmi ?? null,
                chestCm: a.chestCm ?? null,
                waistCm: a.waistCm ?? null,
                hipCm: a.hipCm ?? null,
                thighCm: a.thighCm ?? null,
                armCm: a.armCm ?? null,
                notes: a.notes ?? null,
                createdAt: a.createdAt || now.toISOString(),
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(assessment);
                return { ...encrypted, id: a.id, clientId: a.clientId } as OfflineAssessment;
            }
            return assessment;
        })
    );

    try {
        await db.transaction('rw', db.assessments, db.syncStatus, async () => {
            if (options.replaceAll) {
                await db.assessments.clear();
            } else if (replaceClientIds.length > 0) {
                await db.assessments.where('clientId').anyOf(replaceClientIds).delete();
            }
            if (offlineAssessments.length > 0) {
                await db.assessments.bulkPut(offlineAssessments);
            }
            await updateSyncStatus(db, 'assessments', 'assessments', options.totalCount ?? offlineAssessments.length, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Avaliações salvas com criptografia 100%');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar avaliações:', err);
        throw err;
    }
}

export async function getOfflineAssessments(clientId?: number): Promise<OfflineAssessment[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const rawAssessments = clientId
        ? await db.assessments.where('clientId').equals(clientId).toArray()
        : await db.assessments.toArray();

    if (isDexieCryptoReady()) {
        return Promise.all(rawAssessments.map(a => decryptFromDexie<OfflineAssessment>(a)));
    }
    return rawAssessments;
}

export async function getMyOfflineClientId(): Promise<number | null> {
    if (!isOfflineStorageAvailable()) return null;
    const db = getOfflineDB();
    const tasks = await db.tasks.limit(1).toArray();
    return tasks.length > 0 ? tasks[0].clientId : null;
}

export async function getMyOfflineAssessments(): Promise<OfflineAssessment[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const rawAssessments = await db.assessments.toArray();

    if (isDexieCryptoReady()) {
        return Promise.all(rawAssessments.map(a => decryptFromDexie<OfflineAssessment>(a)));
    }
    return rawAssessments;
}

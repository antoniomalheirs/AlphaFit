import { isDexieCryptoReady, encryptForStorage, decryptFromStorage } from '../dexieCrypto';
import { getOfflineDB, isOfflineStorageAvailable, ensureCryptoRestored } from './db';
import type { MutationType, MutationStatus, OfflineMutation } from './types';

function generateMutationId(): string {
    return `mut_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

export async function addMutationToQueue(
    type: MutationType,
    endpoint: string,
    method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    payload: Record<string, unknown>,
    rollbackData?: Record<string, unknown>
): Promise<string> {
    if (!isOfflineStorageAvailable()) {
        throw new Error('A sincronização offline exige HTTPS ou localhost em um navegador compatível.');
    }

    await ensureCryptoRestored();
    const db = getOfflineDB();
    const mutation: OfflineMutation = {
        id: generateMutationId(),
        type,
        endpoint,
        method,
        payload,
        status: 'PENDING',
        retryCount: 0,
        maxRetries: 3,
        createdAt: new Date(),
        lastAttempt: null,
        error: null,
        rollbackData,
    };

    const encryptedData = await encryptForStorage(mutation);
    const mutationToStore = {
        id: mutation.id,
        type: mutation.type,
        status: mutation.status,
        retryCount: mutation.retryCount,
        maxRetries: mutation.maxRetries,
        createdAt: mutation.createdAt,
        __encryptedData: encryptedData,
    } as unknown as OfflineMutation;

    try {
        await db.mutationQueue.add(mutationToStore);
        if (isDexieCryptoReady()) {
            console.log(`[Offline] 🔐 Mutation queued (encrypted): ${type} -> ${endpoint}`);
        } else {
            console.log(`[Offline] 📥 Mutation queued: ${type} -> ${endpoint}`);
        }
        return mutation.id;
    } catch (err) {
        console.error('[Offline] ❌ Error adding mutation to queue:', err);
        throw err;
    }
}

async function readMutations(): Promise<OfflineMutation[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const allMutations = await db.mutationQueue.toArray();

    return Promise.all(
        allMutations.map(async (mutation) => {
            if (mutation.__encryptedData) {
                return decryptFromStorage<OfflineMutation>(mutation.__encryptedData);
            }
            return mutation;
        })
    );

}

function isRetryable(mutation: OfflineMutation): boolean {
    return (mutation.status === 'PENDING' || mutation.status === 'FAILED')
        && mutation.retryCount < mutation.maxRetries;
}

export async function getPendingMutations(): Promise<OfflineMutation[]> {
    const mutations = await readMutations();
    return mutations
        .filter(isRetryable)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export async function getPendingMutationCount(): Promise<number> {
    const pending = await getPendingMutations();
    return pending.length;
}

/** Return IDs whose offline mutations still depend on locally cached task data. */
export async function getQueuedMutationTargetIds(
    type: MutationType,
): Promise<Set<number>> {
    const pattern = type === 'TASK_DAY_DONE'
        ? /\/api\/client-tasks\/(\d+)(?:\/|$)/
        : type === 'SETS_PROGRESS'
            ? /\/api\/client-task-exercises\/(\d+)(?:\/|$)/
            : null;
    if (!pattern) return new Set();

    const mutations = await readMutations();
    const ids = mutations.flatMap((mutation) => {
        if (mutation.type !== type || mutation.status === 'COMPLETED') return [];
        const match = mutation.endpoint.match(pattern);
        const id = match ? Number(match[1]) : NaN;
        return Number.isSafeInteger(id) && id > 0 ? [id] : [];
    });
    return new Set(ids);
}

export async function getMutationQueueSummary(): Promise<{
    pendingCount: number;
    failedMutations: OfflineMutation[];
}> {
    const mutations = await readMutations();
    return {
        pendingCount: mutations.filter(isRetryable).length,
        failedMutations: mutations.filter((mutation) => mutation.status === 'FAILED'),
    };
}

export async function updateMutationStatus(
    id: string,
    status: MutationStatus,
    error?: string
): Promise<void> {
    if (!isOfflineStorageAvailable()) return;
    await ensureCryptoRestored();
    const db = getOfflineDB();
    const storedMutation = await db.mutationQueue.get(id);
    if (!storedMutation) return;

    const currentMutation = storedMutation.__encryptedData
        ? await decryptFromStorage<OfflineMutation>(storedMutation.__encryptedData)
        : storedMutation;
    const updatedMutation: OfflineMutation = {
        ...currentMutation,
        status,
        lastAttempt: new Date(),
        error: status === 'PENDING'
            ? null
            : error !== undefined ? error : currentMutation.error,
        retryCount: status === 'FAILED'
            ? currentMutation.retryCount + 1
            : status === 'PENDING' ? 0 : currentMutation.retryCount,
    };
    const encryptedData = await encryptForStorage(updatedMutation);

    // Keep the fields used by Dexie's indexes in plaintext; the mutation payload
    // and error details remain inside the encrypted value.
    await db.mutationQueue.put({
        id: updatedMutation.id,
        type: updatedMutation.type,
        status: updatedMutation.status,
        retryCount: updatedMutation.retryCount,
        maxRetries: updatedMutation.maxRetries,
        createdAt: updatedMutation.createdAt,
        __encryptedData: encryptedData,
    } as unknown as OfflineMutation);
}

export async function clearCompletedMutations(): Promise<number> {
    if (!isOfflineStorageAvailable()) return 0;
    const db = getOfflineDB();
    return db.mutationQueue.where('status').equals('COMPLETED').delete();
}

export async function clearExhaustedMutations(): Promise<number> {
    if (!isOfflineStorageAvailable()) return 0;
    const db = getOfflineDB();
    const exhausted = await db.mutationQueue
        .filter(m => m.status === 'FAILED' && m.retryCount >= m.maxRetries)
        .toArray();

    const ids = exhausted.map(m => m.id);
    if (ids.length > 0) {
        await db.mutationQueue.bulkDelete(ids);
        console.log(`[Offline] 🗑️ Cleared ${ids.length} exhausted mutations`);
    }
    return ids.length;
}

export async function processMutationQueue(): Promise<{
    processed: number;
    failed: number;
    remaining: number;
}> {
    const pending = await getPendingMutations();
    let processed = 0;
    let failed = 0;

    console.log(`[Offline] 🔄 Processing ${pending.length} pending mutations...`);

    for (const mutation of pending) {
        await updateMutationStatus(mutation.id, 'PROCESSING');

        try {
            const response = await fetch(mutation.endpoint, {
                method: mutation.method,
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(mutation.payload),
            });

            if (response.ok) {
                await updateMutationStatus(mutation.id, 'COMPLETED');
                processed++;
                console.log(`[Offline] ✅ Mutation synced: ${mutation.type}`);
            } else {
                const errorText = await response.text();
                await updateMutationStatus(mutation.id, 'FAILED', `HTTP ${response.status}: ${errorText}`);
                failed++;
                console.warn(`[Offline] ⚠️ Mutation failed: ${mutation.type} - ${response.status}`);
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Unknown error';
            await updateMutationStatus(mutation.id, 'FAILED', errorMessage);
            failed++;
            console.error(`[Offline] ❌ Mutation error: ${mutation.type}`, err);
        }

        await new Promise(resolve => setTimeout(resolve, 100));
    }

    await clearCompletedMutations();
    const remaining = await getPendingMutationCount();

    console.log(`[Offline] 📊 Queue processed: ${processed} synced, ${failed} failed, ${remaining} remaining`);

    return { processed, failed, remaining };
}

export async function requestBackgroundSync(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
        return false;
    }

    try {
        const registration = await navigator.serviceWorker.ready;
        if ('sync' in registration) {
            await (registration as ServiceWorkerRegistration & { sync: { register(tag: string): Promise<void> } }).sync.register('offline-mutations');
            console.log('[Offline] 📡 Background sync registered');
            return true;
        }
    } catch (err) {
        console.warn('[Offline] Background sync not available:', err);
    }
    return false;
}

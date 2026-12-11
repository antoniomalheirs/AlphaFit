import { isDexieCryptoReady, encryptForDexie, decryptFromDexie } from '../dexieCrypto';
import { getOfflineDB, isOfflineStorageAvailable, ensureCryptoRestored, updateSyncStatus } from './db';
import type { OfflineFeedbackThread, OfflineFeedbackMessage } from './types';

export async function syncFeedbackThreadsToOffline(
    threads: unknown[],
    options: { replaceAll?: boolean } = {},
): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar feedback threads');
        return;
    }
    if (!threads || threads.length === 0) {
        if (options.replaceAll) {
            const db = getOfflineDB();
            const now = new Date();
            await db.transaction('rw', db.feedbackThreads, db.feedbackMessages, db.syncStatus, async () => {
                await db.feedbackThreads.clear();
                await db.feedbackMessages.clear();
                await updateSyncStatus(db, 'feedbackThreads', 'feedbackThreads', 0, now);
            });
        }
        return;
    }

    const db = getOfflineDB();
    const now = new Date();

    const offlineThreads = await Promise.all(
        (threads as Array<OfflineFeedbackThread & {
            trainerId?: string;
            client?: { name?: string | null; authUser?: { image?: string | null } | null } | null;
            clientTask?: { title?: string | null } | null;
            messages?: Array<{ content?: string; isFromClient?: boolean; createdAt?: string | Date }>;
        }>).map(async (t) => {
            const lastMessage = t.messages?.[0] ?? null;
            const thread: OfflineFeedbackThread = {
                id: t.id,
                clientId: t.clientId,
                providerId: t.trainerId || t.providerId || '',
                clientTaskId: t.clientTaskId ?? null,
                clientName: t.client?.name ?? null,
                clientAvatarUrl: t.client?.authUser?.image ?? null,
                taskTitle: t.clientTask?.title ?? null,
                lastMessageContent: lastMessage?.content ?? null,
                lastMessageIsFromClient: lastMessage?.isFromClient ?? null,
                lastMessageCreatedAt: lastMessage?.createdAt
                    ? (typeof lastMessage.createdAt === 'string'
                        ? lastMessage.createdAt
                        : new Date(lastMessage.createdAt).toISOString())
                    : null,
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(thread);
                return { ...encrypted, id: t.id } as OfflineFeedbackThread;
            }
            return thread;
        })
    );

    try {
        await db.transaction('rw', db.feedbackThreads, db.feedbackMessages, db.syncStatus, async () => {
            if (options.replaceAll) {
                await db.feedbackThreads.clear();
                await db.feedbackMessages.clear();
            }
            await db.feedbackThreads.bulkPut(offlineThreads);
            await updateSyncStatus(db, 'feedbackThreads', 'feedbackThreads', offlineThreads.length, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Feedback threads salvos com criptografia 100%');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar feedback threads:', err);
        throw err;
    }
}

export async function getOfflineFeedbackThreads(): Promise<OfflineFeedbackThread[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const rawThreads = await db.feedbackThreads.toArray();

    if (isDexieCryptoReady()) {
        return Promise.all(rawThreads.map(t => decryptFromDexie<OfflineFeedbackThread>(t)));
    }
    return rawThreads;
}

export async function syncFeedbackMessagesToOffline(threadId: number, messages: unknown[]): Promise<void> {
    if (!isOfflineStorageAvailable()) return;
    if (!messages) return;

    const db = getOfflineDB();
    const now = new Date();

    const offlineMessages = await Promise.all(
        (messages as Array<OfflineFeedbackMessage & { author?: { name?: string } }>).map(async (m) => {
            const message: OfflineFeedbackMessage = {
                id: m.id,
                threadId,
                content: m.content || '',
                isFromClient: m.isFromClient ?? false,
                authorName: m.author?.name || m.authorName || null,
                createdAt: m.createdAt || new Date().toISOString(),
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(message);
                return { ...encrypted, id: m.id, threadId: Number(threadId) } as OfflineFeedbackMessage;
            }
            return message;
        })
    );

    try {
        await db.transaction('rw', db.feedbackMessages, async () => {
            await db.feedbackMessages.where('threadId').equals(threadId).delete();
            await db.feedbackMessages.bulkPut(offlineMessages);
        });
        if (isDexieCryptoReady()) {
            console.log(`[Offline] 🔐 Mensagens do thread ${threadId} salvas com criptografia`);
        }
    } catch (err) {
        console.error(`[Offline] ❌ Erro ao salvar mensagens do thread ${threadId}:`, err);
    }
}

export async function getOfflineFeedbackMessages(threadId: number): Promise<OfflineFeedbackMessage[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const rawMessages = await db.feedbackMessages.where('threadId').equals(threadId).sortBy('createdAt');

    if (isDexieCryptoReady()) {
        return Promise.all(rawMessages.map(m => decryptFromDexie<OfflineFeedbackMessage>(m)));
    }
    return rawMessages;
}

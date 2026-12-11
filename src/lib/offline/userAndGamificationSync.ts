import { isDexieCryptoReady, encryptForDexie, decryptFromDexie } from '../dexieCrypto';
import {
    getOfflineDB,
    isOfflineStorageAvailable,
    ensureCryptoRestored,
    updateSyncStatus,
    clearAllOfflineData,
} from './db';
import type {
    OfflineUser,
    OfflineTodo,
    OfflineClientHeatmap,
    OfflineAchievements,
    OfflineLeaderboard,
} from './types';

export async function syncUserToOffline(user: unknown): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar usuário');
        return;
    }
    if (!user) return;

    const u = user as OfflineUser;
    const db = getOfflineDB();
    const now = new Date();

    try {
        const existingUsers = await db.user.toArray();
        const existingUser = existingUsers[0];
        const existingId = existingUser?.id != null ? String(existingUser.id) : null;
        const newId = u?.id != null ? String(u.id) : null;

        console.log('[Offline] Verificando identidade de usuário:', { existingId, newId });

        if (existingId && newId && existingId !== newId) {
            console.log('[Offline] Identidade de usuário alterada; limpando dados antigos');
            await clearAllOfflineData();
        } else if (existingId && !newId) {
            console.warn('[Offline] ⚠️ Novo usuário sem ID válido, mantendo dados existentes');
        }
    } catch (err) {
        console.warn('[Offline] Erro ao verificar usuário existente:', err);
    }

    const offlineUser: OfflineUser = {
        id: u.id,
        name: u.name || '',
        email: u.email || '',
        image: u.image || null,
        role: u.role || 'CLIENT',
        syncedAt: now,
    };

    let userToStore = offlineUser;
    if (isDexieCryptoReady()) {
        const encrypted = await encryptForDexie(offlineUser);
        userToStore = { ...encrypted, id: u.id } as OfflineUser;
    }

    try {
        await db.transaction('rw', db.user, db.syncStatus, async () => {
            await db.user.clear();
            await db.user.put(userToStore);
            await updateSyncStatus(db, 'user', 'user', 1, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] Usuário salvo com dados criptografados');
        } else {
            console.log(`[Offline] ✅ Usuário salvo: ${offlineUser.name} (${offlineUser.role})`);
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar usuário:', err);
        throw err;
    }
}

export async function getOfflineUser(): Promise<OfflineUser | null> {
    if (!isOfflineStorageAvailable()) return null;
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const users = await db.user.toArray();
    const user = users[0] || null;

    if (user && isDexieCryptoReady()) {
        return decryptFromDexie<OfflineUser>(user);
    }
    return user;
}

export async function syncTodosToOffline(todos: unknown[]): Promise<void> {
    if (!isOfflineStorageAvailable()) {
        console.warn('[Offline] Storage não disponível para salvar todos');
        return;
    }
    if (!todos || todos.length === 0) return;

    const db = getOfflineDB();
    const now = new Date();

    const offlineTodos = await Promise.all(
        (todos as OfflineTodo[]).map(async (t) => {
            const todo: OfflineTodo = {
                id: t.id,
                title: t.title || '',
                done: t.done ?? false,
                userId: t.userId || '',
                createdAt: t.createdAt || now.toISOString(),
                syncedAt: now,
            };

            if (isDexieCryptoReady()) {
                const encrypted = await encryptForDexie(todo);
                return { ...encrypted, id: t.id } as OfflineTodo;
            }
            return todo;
        })
    );

    try {
        await db.transaction('rw', db.todos, db.syncStatus, async () => {
            await db.todos.bulkPut(offlineTodos);
            await updateSyncStatus(db, 'todos', 'todos', offlineTodos.length, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Todos salvos com criptografia 100%');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar todos:', err);
        throw err;
    }
}

export async function getOfflineTodos(): Promise<OfflineTodo[]> {
    if (!isOfflineStorageAvailable()) return [];
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const rawTodos = await db.todos.toArray();

    if (isDexieCryptoReady()) {
        return Promise.all(rawTodos.map(t => decryptFromDexie<OfflineTodo>(t)));
    }
    return rawTodos;
}

export async function syncClientHeatmapToOffline(clientId: number, heatmapData: unknown): Promise<void> {
    if (!isOfflineStorageAvailable()) return;
    if (!heatmapData) return;

    const hm = heatmapData as Partial<OfflineClientHeatmap>;
    const db = getOfflineDB();
    const now = new Date();

    const offlineHeatmap: OfflineClientHeatmap = {
        clientId,
        volumes: hm.volumes || {},
        maxCompleted: hm.maxCompleted ?? 0,
        totalExercises: hm.totalExercises ?? 0,
        dateRange: hm.dateRange || null,
        syncedAt: now,
    };

    let heatmapToStore = offlineHeatmap;
    if (isDexieCryptoReady()) {
        const encrypted = await encryptForDexie(offlineHeatmap);
        heatmapToStore = { ...encrypted, clientId } as OfflineClientHeatmap;
    }

    try {
        await db.clientHeatmaps.put(heatmapToStore);
        if (isDexieCryptoReady()) {
            console.log(`[Offline] 🔐 Heatmap do cliente ${clientId} salvo com criptografia`);
        }
    } catch (err) {
        console.error(`[Offline] ❌ Erro ao salvar heatmap do cliente ${clientId}:`, err);
    }
}

export async function getOfflineClientHeatmap(clientId: number): Promise<OfflineClientHeatmap | null> {
    if (!isOfflineStorageAvailable()) return null;
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const heatmap = await db.clientHeatmaps.get(clientId);

    if (heatmap && isDexieCryptoReady()) {
        return decryptFromDexie<OfflineClientHeatmap>(heatmap);
    }
    return heatmap || null;
}

export async function getMyOfflineHeatmap(): Promise<OfflineClientHeatmap | null> {
    if (!isOfflineStorageAvailable()) return null;
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const heatmap = await db.clientHeatmaps.get(0);

    if (heatmap && isDexieCryptoReady()) {
        return decryptFromDexie<OfflineClientHeatmap>(heatmap);
    }
    return heatmap ?? null;
}

export async function syncAchievementsToOffline(data: unknown): Promise<void> {
    if (!isOfflineStorageAvailable()) return;
    if (!data) return;

    const d = data as Partial<OfflineAchievements>;
    const db = getOfflineDB();
    const now = new Date();

    const offlineAchievements: OfflineAchievements = {
        id: 'current',
        streak: d.streak || { current: 0, longest: 0, totalWorkouts: 0, lastTrainingDate: null },
        badges: d.badges || [],
        xp: d.xp || null,
        stats: d.stats || { totalBadgesEarned: 0, totalBadgesAvailable: 0 },
        syncedAt: now,
    };

    let achievementsToStore = offlineAchievements;
    if (isDexieCryptoReady()) {
        const encrypted = await encryptForDexie(offlineAchievements);
        achievementsToStore = { ...encrypted, id: 'current' } as OfflineAchievements;
    }

    try {
        await db.transaction('rw', db.achievements, db.syncStatus, async () => {
            await db.achievements.put(achievementsToStore);
            await updateSyncStatus(db, 'achievements', 'achievements', 1, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Achievements salvos com criptografia');
        } else {
            console.log('[Offline] ✅ Achievements salvos offline');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar achievements:', err);
    }
}

export async function getOfflineAchievements(): Promise<OfflineAchievements | null> {
    if (!isOfflineStorageAvailable()) return null;
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const result = await db.achievements.get('current');

    if (result && isDexieCryptoReady()) {
        return decryptFromDexie<OfflineAchievements>(result);
    }
    return result ?? null;
}

export async function syncLeaderboardToOffline(data: unknown): Promise<void> {
    if (!isOfflineStorageAvailable()) return;
    if (!data) return;

    const d = data as Partial<OfflineLeaderboard>;
    const db = getOfflineDB();
    const now = new Date();

    const offlineLeaderboard: OfflineLeaderboard = {
        id: 'current',
        streakRanking: d.streakRanking || [],
        workoutRanking: d.workoutRanking || [],
        currentUserStreakRank: d.currentUserStreakRank ?? null,
        currentUserWorkoutRank: d.currentUserWorkoutRank ?? null,
        syncedAt: now,
    };

    let leaderboardToStore = offlineLeaderboard;
    if (isDexieCryptoReady()) {
        const encrypted = await encryptForDexie(offlineLeaderboard);
        leaderboardToStore = { ...encrypted, id: 'current' } as OfflineLeaderboard;
    }

    try {
        await db.transaction('rw', db.leaderboard, db.syncStatus, async () => {
            await db.leaderboard.put(leaderboardToStore);
            await updateSyncStatus(db, 'leaderboard', 'leaderboard', 1, now);
        });
        if (isDexieCryptoReady()) {
            console.log('[Offline] 🔐 Leaderboard salvo com criptografia');
        } else {
            console.log('[Offline] ✅ Leaderboard salvo offline');
        }
    } catch (err) {
        console.error('[Offline] ❌ Erro ao salvar leaderboard:', err);
    }
}

export async function getOfflineLeaderboard(): Promise<OfflineLeaderboard | null> {
    if (!isOfflineStorageAvailable()) return null;
    await ensureCryptoRestored();

    const db = getOfflineDB();
    const result = await db.leaderboard.get('current');

    if (result && isDexieCryptoReady()) {
        return decryptFromDexie<OfflineLeaderboard>(result);
    }
    return result ?? null;
}

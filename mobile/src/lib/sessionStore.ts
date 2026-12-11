import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
    clearAllUserCacheData,
    PROFILE_CACHE_TTL_MS,
    readScopedCache,
    removeLegacyCacheData,
    writeScopedCache,
} from './cache';

const AUTH_TOKEN_KEY = 'auth_token';
const AUTH_USER_ID_KEY = 'auth_user_id';
const LEGACY_TOKEN_KEY = 'auth_token_fallback';

type UserProfile = { id: string; [key: string]: unknown };

let sessionExpiredHandler: (() => void) | null = null;

export async function getStoredAuthToken(): Promise<string | null> {
    let secureToken: string | null;
    try {
        secureToken = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
    } catch {
        await AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => undefined);
        return null;
    }
    if (secureToken) return secureToken;

    let legacyToken: string | null;
    try {
        legacyToken = await AsyncStorage.getItem(LEGACY_TOKEN_KEY);
    } catch {
        return null;
    }
    if (!legacyToken) return null;

    try {
        await SecureStore.setItemAsync(AUTH_TOKEN_KEY, legacyToken);
    } catch {
        await AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => undefined);
        return null;
    }

    await AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => undefined);
    await SecureStore.deleteItemAsync(AUTH_USER_ID_KEY).catch(() => undefined);
    await clearAllUserCacheData().catch(() => undefined);
    return legacyToken;
}

export async function getSessionUserId(): Promise<string | null> {
    try {
        return await SecureStore.getItemAsync(AUTH_USER_ID_KEY);
    } catch {
        return null;
    }
}

export async function setSessionUserId(userId: string): Promise<void> {
    if (!userId) throw new Error('AUTH_USER_ID_REQUIRED');
    await SecureStore.setItemAsync(AUTH_USER_ID_KEY, userId);
}

export async function saveAuthenticatedSession(token: string, user: UserProfile): Promise<void> {
    const userId = String(user?.id || '');
    if (!token || !userId) throw new Error('INVALID_AUTH_SESSION');

    const previousUserId = await getSessionUserId();
    if (previousUserId && previousUserId !== userId) {
        await clearAllUserCacheData();
    }

    try {
        await SecureStore.setItemAsync(AUTH_USER_ID_KEY, userId);
        await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
    } catch {
        await Promise.all([
            SecureStore.deleteItemAsync(AUTH_TOKEN_KEY).catch(() => undefined),
            SecureStore.deleteItemAsync(AUTH_USER_ID_KEY).catch(() => undefined),
        ]);
        throw new Error('SECURE_SESSION_STORAGE_UNAVAILABLE');
    }

    await AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => undefined);
    await removeLegacyCacheData().catch(() => undefined);
    await setCachedUserProfile(userId, user).catch(() => undefined);
}

export async function getCachedUserProfile(userId: string): Promise<UserProfile | null> {
    return readScopedCache<UserProfile>(userId, 'user-profile');
}

export async function setCachedUserProfile(userId: string, user: UserProfile): Promise<void> {
    await writeScopedCache(userId, 'user-profile', user, PROFILE_CACHE_TTL_MS);
}

export async function updateCachedUserProfile(
    userId: string,
    updates: Partial<UserProfile>,
): Promise<void> {
    const current = await getCachedUserProfile(userId);
    if (current) await setCachedUserProfile(userId, { ...current, ...updates });
}

export async function clearLocalSession(): Promise<void> {
    await Promise.all([
        SecureStore.deleteItemAsync(AUTH_TOKEN_KEY).catch(() => undefined),
        SecureStore.deleteItemAsync(AUTH_USER_ID_KEY).catch(() => undefined),
        AsyncStorage.removeItem(LEGACY_TOKEN_KEY).catch(() => undefined),
    ]);
    await clearAllUserCacheData().catch(() => undefined);
}

export async function expireLocalSession(): Promise<void> {
    await clearLocalSession();
    sessionExpiredHandler?.();
}

export function setSessionExpiredHandler(handler: (() => void) | null): () => void {
    sessionExpiredHandler = handler;
    return () => {
        if (sessionExpiredHandler === handler) sessionExpiredHandler = null;
    };
}

export async function cleanLegacySessionData(): Promise<void> {
    await removeLegacyCacheData().catch(() => undefined);
}

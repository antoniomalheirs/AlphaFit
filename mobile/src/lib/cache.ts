import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import CryptoJS from 'crypto-js';

const CACHE_KEY_ID = 'alphafit_cache_encryption_key_v2';
const CACHE_PREFIX = 'alphafit:v2:';
const LEGACY_SECURE_KEYS = ['cache_aes_256_key', 'user_data'];
const LEGACY_ASYNC_KEYS = new Set([
    'user_data',
    'last_sync_timestamp',
    'fallback_cache_key',
    'auth_token_fallback',
]);

export const API_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const PROFILE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type CacheEnvelope<T> = {
    version: 2;
    ownerId: string;
    expiresAt: number;
    payload: T;
};

let encryptionKeyPromise: Promise<string> | null = null;

function bytesToHex(bytes: Uint8Array): string {
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function getStorageKey(ownerId: string, logicalKey: string): string {
    const ownerHash = CryptoJS.SHA256(ownerId).toString(CryptoJS.enc.Hex);
    const itemHash = CryptoJS.SHA256(logicalKey).toString(CryptoJS.enc.Hex);
    return `${CACHE_PREFIX}${ownerHash}:${itemHash}`;
}

async function loadEncryptionKey(): Promise<string> {
    const saved = await SecureStore.getItemAsync(CACHE_KEY_ID);
    if (saved && /^[a-f\d]{128}$/i.test(saved)) return saved;

    const randomBytes = await Crypto.getRandomBytesAsync(64);
    const generated = bytesToHex(randomBytes);
    await SecureStore.setItemAsync(CACHE_KEY_ID, generated);
    return generated;
}

async function getEncryptionKey(): Promise<string> {
    if (!encryptionKeyPromise) encryptionKeyPromise = loadEncryptionKey();
    try {
        return await encryptionKeyPromise;
    } catch (error) {
        encryptionKeyPromise = null;
        throw error;
    }
}

async function encrypt(plaintext: string): Promise<string> {
    const keyMaterial = await getEncryptionKey();
    const randomIv = bytesToHex(await Crypto.getRandomBytesAsync(16));
    const encryptionKey = CryptoJS.enc.Hex.parse(keyMaterial.slice(0, 64));
    const integrityKey = CryptoJS.enc.Hex.parse(keyMaterial.slice(64));
    const iv = CryptoJS.enc.Hex.parse(randomIv);
    const encrypted = CryptoJS.AES.encrypt(plaintext, encryptionKey, {
        iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7,
    });
    const ciphertext = encrypted.ciphertext.toString(CryptoJS.enc.Base64);
    const mac = CryptoJS.HmacSHA256(`${randomIv}:${ciphertext}`, integrityKey)
        .toString(CryptoJS.enc.Hex);

    return `v2:${randomIv}:${ciphertext}:${mac}`;
}

function constantTimeEquals(left: string, right: string): boolean {
    if (left.length !== right.length) return false;
    let difference = 0;
    for (let index = 0; index < left.length; index += 1) {
        difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
    }
    return difference === 0;
}

async function decrypt(value: string): Promise<string | null> {
    const [version, ivHex, ciphertext, receivedMac, extra] = value.split(':');
    if (version !== 'v2' || !/^[a-f\d]{32}$/i.test(ivHex || '') || !ciphertext || !receivedMac || extra) {
        return null;
    }

    try {
        const keyMaterial = await getEncryptionKey();
        const encryptionKey = CryptoJS.enc.Hex.parse(keyMaterial.slice(0, 64));
        const integrityKey = CryptoJS.enc.Hex.parse(keyMaterial.slice(64));
        const expectedMac = CryptoJS.HmacSHA256(`${ivHex}:${ciphertext}`, integrityKey)
            .toString(CryptoJS.enc.Hex);
        if (!constantTimeEquals(expectedMac, receivedMac)) return null;

        const bytes = CryptoJS.AES.decrypt(ciphertext, encryptionKey, {
            iv: CryptoJS.enc.Hex.parse(ivHex),
            mode: CryptoJS.mode.CBC,
            padding: CryptoJS.pad.Pkcs7,
        });
        return bytes.toString(CryptoJS.enc.Utf8) || null;
    } catch {
        return null;
    }
}

export async function writeScopedCache<T>(
    ownerId: string,
    logicalKey: string,
    payload: T,
    ttlMs: number = API_CACHE_TTL_MS,
): Promise<void> {
    if (!ownerId) return;
    const envelope: CacheEnvelope<T> = {
        version: 2,
        ownerId,
        expiresAt: Date.now() + ttlMs,
        payload,
    };
    const encrypted = await encrypt(JSON.stringify(envelope));
    await AsyncStorage.setItem(getStorageKey(ownerId, logicalKey), encrypted);
}

export async function readScopedCache<T>(
    ownerId: string,
    logicalKey: string,
): Promise<T | null> {
    if (!ownerId) return null;
    const storageKey = getStorageKey(ownerId, logicalKey);
    const stored = await AsyncStorage.getItem(storageKey);
    if (!stored) return null;

    const plaintext = await decrypt(stored);
    if (!plaintext) {
        await AsyncStorage.removeItem(storageKey).catch(() => undefined);
        return null;
    }

    try {
        const envelope = JSON.parse(plaintext) as CacheEnvelope<T>;
        if (envelope.version !== 2 || envelope.ownerId !== ownerId || envelope.expiresAt <= Date.now()) {
            await AsyncStorage.removeItem(storageKey);
            return null;
        }
        return envelope.payload;
    } catch {
        await AsyncStorage.removeItem(storageKey).catch(() => undefined);
        return null;
    }
}

export async function removeLegacyCacheData(): Promise<void> {
    const keys = await AsyncStorage.getAllKeys();
    const legacyKeys = keys.filter(key =>
        LEGACY_ASYNC_KEYS.has(key) || key.startsWith('cache_'),
    );
    if (legacyKeys.length) await AsyncStorage.multiRemove(legacyKeys);
    await Promise.all(LEGACY_SECURE_KEYS.map(key => SecureStore.deleteItemAsync(key).catch(() => undefined)));
}

export async function clearAllUserCacheData(): Promise<void> {
    const keys = await AsyncStorage.getAllKeys();
    const cacheKeys = keys.filter(key =>
        key.startsWith(CACHE_PREFIX) ||
        LEGACY_ASYNC_KEYS.has(key) ||
        key.startsWith('cache_'),
    );
    if (cacheKeys.length) await AsyncStorage.multiRemove(cacheKeys);

    await Promise.all([
        SecureStore.deleteItemAsync(CACHE_KEY_ID).catch(() => undefined),
        ...LEGACY_SECURE_KEYS.map(key => SecureStore.deleteItemAsync(key).catch(() => undefined)),
    ]);
    encryptionKeyPromise = null;
}

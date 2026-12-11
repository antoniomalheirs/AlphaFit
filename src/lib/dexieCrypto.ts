// src/lib/dexieCrypto.ts
/**
 * Dexie Encryption Middleware
 * 
 * Provides encryption/decryption for all data stored in IndexedDB via Dexie.
 * Uses Web Crypto API with AES-GCM 256-bit encryption.
 * 
 * Each user has a random, non-extractable AES key persisted as a CryptoKey in IndexedDB.
 * Raw key material is never written to localStorage.
 * 
 * 🔐 SECURITY: Logs are only shown in development mode.
 * 🔐 SECURITY: Decryption failures are reported to Sentry.
 */

import { isWebCryptoAvailable } from './webCrypto';
import * as Sentry from '@sentry/nextjs';

// Configuration
const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12;
const KEY_DB_NAME = 'alphafit-crypto-keys';
const KEY_DB_VERSION = 1;
const KEY_STORE_NAME = 'keys';
const STORAGE_KEY = 'dexie_crypto_key';
const USER_ID_STORAGE_KEY = 'dexie_crypto_user_id';

// Environment checks
const isDev = typeof process !== 'undefined' && process.env.NODE_ENV === 'development';
// Cached encryption key
let cachedKey: CryptoKey | null = null;
let isInitialized = false;

/**
 * Debug logging - only in development mode
 */
function debugLog(message: string, ...args: unknown[]): void {
    if (isDev) {
        console.log(message, ...args);
    }
}

/**
 * Report security errors to Sentry
 */
function reportSecurityError(error: Error, context: string): void {
    Sentry.captureException(error, {
        tags: {
            component: 'dexieCrypto',
            context,
        },
        level: 'error',
    });
}

/**
 * Convert Base64 to ArrayBuffer
 */
function base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer as ArrayBuffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let index = 0; index < bytes.length; index++) binary += String.fromCharCode(bytes[index]);
    return btoa(binary);
}

function openKeyDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(KEY_DB_NAME, KEY_DB_VERSION);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(KEY_STORE_NAME)) {
                request.result.createObjectStore(KEY_STORE_NAME);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('Could not open crypto key storage'));
    });
}

async function getPersistedKey(userId: string): Promise<CryptoKey | null> {
    const database = await openKeyDatabase();
    try {
        return await new Promise((resolve, reject) => {
            const transaction = database.transaction(KEY_STORE_NAME, 'readonly');
            const request = transaction.objectStore(KEY_STORE_NAME).get(userId) as IDBRequest<CryptoKey | undefined>;
            request.onsuccess = () => resolve(request.result ?? null);
            request.onerror = () => reject(request.error ?? new Error('Could not read crypto key'));
        });
    } finally {
        database.close();
    }
}

async function persistKey(userId: string, key: CryptoKey): Promise<void> {
    const database = await openKeyDatabase();
    try {
        await new Promise<void>((resolve, reject) => {
            const transaction = database.transaction(KEY_STORE_NAME, 'readwrite');
            transaction.objectStore(KEY_STORE_NAME).put(key, userId);
            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error ?? new Error('Could not persist crypto key'));
            transaction.onabort = () => reject(transaction.error ?? new Error('Crypto key storage transaction aborted'));
        });
    } finally {
        database.close();
    }
}

async function getOrMigrateKey(userId: string, createIfMissing: boolean): Promise<CryptoKey | null> {
    const persisted = await getPersistedKey(userId);
    if (persisted) {
        const valid = !persisted.extractable &&
            persisted.algorithm.name === ALGORITHM &&
            persisted.usages.includes('encrypt') &&
            persisted.usages.includes('decrypt');
        if (valid) return persisted;
        throw new Error('Stored offline encryption key is invalid');
    }

    const storedOwner = localStorage.getItem(USER_ID_STORAGE_KEY);
    const legacyRawKey = localStorage.getItem(STORAGE_KEY);
    if (!persisted && legacyRawKey && storedOwner === userId) {
        const legacyKey = await crypto.subtle.importKey(
            'raw',
            base64ToArrayBuffer(legacyRawKey),
            { name: ALGORITHM, length: KEY_LENGTH },
            false,
            ['encrypt', 'decrypt'],
        );
        await persistKey(userId, legacyKey);
        localStorage.removeItem(STORAGE_KEY);
        return legacyKey;
    }

    if (!createIfMissing) return null;

    const key = await crypto.subtle.generateKey(
        { name: ALGORITHM, length: KEY_LENGTH },
        false,
        ['encrypt', 'decrypt'],
    );
    await persistKey(userId, key);
    return key;
}

/**
 * Initialize encryption with user ID.
 * Must be called after user logs in.
 */
export async function initDexieCrypto(userId: string): Promise<void> {
    if (!isWebCryptoAvailable()) {
        debugLog('[DexieCrypto] Web Crypto not available, data will NOT be encrypted');
        return;
    }

    try {
        cachedKey = await getOrMigrateKey(userId, true);
        isInitialized = true;
        localStorage.setItem(USER_ID_STORAGE_KEY, userId);
        localStorage.removeItem(STORAGE_KEY);

        debugLog('[DexieCrypto] 🔐 Encryption initialized');
    } catch (error) {
        reportSecurityError(error instanceof Error ? error : new Error(String(error)), 'initDexieCrypto');
        isInitialized = false;
    }
}

/**
 * Restore encryption key from storage (for page reloads).
 */
export async function restoreDexieCrypto(userId?: string): Promise<boolean> {
    if (!isWebCryptoAvailable()) return false;
    if (!userId) return false;

    try {
        const storedUserId = localStorage.getItem(USER_ID_STORAGE_KEY);
        if (storedUserId && storedUserId !== userId) {
            cachedKey = null;
            isInitialized = false;
            return false;
        }
        cachedKey = await getOrMigrateKey(userId, false);
        if (!cachedKey) {
            isInitialized = false;
            return false;
        }
        isInitialized = true;
        localStorage.setItem(USER_ID_STORAGE_KEY, userId);
        localStorage.removeItem(STORAGE_KEY);
        debugLog('[DexieCrypto] 🔐 Encryption restored from session');
        return true;
    } catch (error) {
        debugLog('[DexieCrypto] Failed to restore key:', error);
        return false;
    }
}

/**
 * Clear persisted offline keys when the local offline store is being purged.
 */
export async function clearDexieCrypto(): Promise<void> {
    cachedKey = null;
    isInitialized = false;
    if (typeof localStorage !== "undefined") {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(USER_ID_STORAGE_KEY);
    }
    if (typeof indexedDB !== "undefined") {
        const database = await openKeyDatabase();
        try {
            await new Promise<void>((resolve, reject) => {
                const transaction = database.transaction(KEY_STORE_NAME, "readwrite");
                transaction.objectStore(KEY_STORE_NAME).clear();
                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error ?? new Error("Could not clear offline keys"));
                transaction.onabort = () => reject(transaction.error ?? new Error("Offline key cleanup aborted"));
            });
        } finally {
            database.close();
        }
    }
    debugLog('[DexieCrypto] 🔐 Encryption cleared');
}

/**
 * Check if encryption is ready.
 */
export function isDexieCryptoReady(): boolean {
    return isInitialized && cachedKey !== null;
}

/**
 * Encrypt data before storing in IndexedDB.
 * 🔐 SECURITY: Throws if encryption is unavailable; offline data is never plaintext.
 */
export async function encryptForStorage<T>(data: T): Promise<string> {
    if (!isDexieCryptoReady() || !cachedKey) {
        const error = new Error('Cannot store offline data without encryption');
        reportSecurityError(error, 'encryptForStorage:noCrypto');
        throw error;
    }

    try {
        const encoder = new TextEncoder();
        const plaintext = encoder.encode(JSON.stringify(data));
        const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

        const ciphertext = await crypto.subtle.encrypt(
            { name: ALGORITHM, iv },
            cachedKey,
            plaintext
        );

        return JSON.stringify({
            __encrypted: true,
            iv: arrayBufferToBase64(iv.buffer as ArrayBuffer),
            data: arrayBufferToBase64(ciphertext),
        });
    } catch (error) {
        reportSecurityError(error instanceof Error ? error : new Error(String(error)), 'encryptForStorage:failed');

        throw error;
    }
}

/**
 * Decrypt data when reading from IndexedDB.
 */
export async function decryptFromStorage<T>(stored: string): Promise<T> {
    try {
        const parsed = JSON.parse(stored);

        // Plain data (not encrypted)
        if (parsed.__plain) {
            return parsed.data as T;
        }

        // Not encrypted format (legacy data)
        if (!parsed.__encrypted) {
            return parsed as T;
        }

        // Encrypted data
        if (!isDexieCryptoReady() || !cachedKey) {
            // 🔄 Lazy restore: Try to restore keys from session if not ready
            // this fixes race conditions where data is read before InitialSync runs
            const error = new Error('Encryption not initialized for the active user');
            reportSecurityError(error, 'decryptFromStorage:notInitialized');
            throw error;
        }

        if (!cachedKey) {
            throw new Error('Encryption key not available');
        }

        const iv = new Uint8Array(base64ToArrayBuffer(parsed.iv));
        const ciphertext = base64ToArrayBuffer(parsed.data);

        const plaintext = await crypto.subtle.decrypt(
            { name: ALGORITHM, iv },
            cachedKey,
            ciphertext
        );

        const decoder = new TextDecoder();
        return JSON.parse(decoder.decode(plaintext));
    } catch (error) {
        // 🔐 SECURITY: Report decryption failures to Sentry for monitoring
        reportSecurityError(error instanceof Error ? error : new Error(String(error)), 'decryptFromStorage:failed');
        throw error;
    }
}

/**
 * Encrypt an object's sensitive fields (for partial encryption).
 * Keeps id and other index fields unencrypted for Dexie queries.
 */
export async function encryptSensitiveFields<T extends { id?: number | string }>(
    obj: T,
    sensitiveFields: (keyof T)[]
): Promise<T & { __encryptedFields?: string }> {
    if (!isDexieCryptoReady()) {
        return obj;
    }

    const result = { ...obj } as T & { __encryptedFields?: string };
    const toEncrypt: Partial<T> = {};

    for (const field of sensitiveFields) {
        if (field in obj && field !== 'id') {
            toEncrypt[field] = obj[field];
            delete (result as Partial<T>)[field];
        }
    }

    if (Object.keys(toEncrypt).length > 0) {
        result.__encryptedFields = await encryptForStorage(toEncrypt);
    }

    return result;
}

/**
 * Decrypt an object's sensitive fields.
 */
export async function decryptSensitiveFields<T>(
    obj: T & { __encryptedFields?: string }
): Promise<T> {
    if (!obj.__encryptedFields) {
        return obj;
    }

    try {
        const decrypted = await decryptFromStorage<Partial<T>>(obj.__encryptedFields);
        const result = { ...obj, ...decrypted };
        delete (result as { __encryptedFields?: string }).__encryptedFields;
        return result as T;
    } catch {
        // Return object without encrypted fields if decryption fails
        const result = { ...obj };
        delete (result as { __encryptedFields?: string }).__encryptedFields;
        return result as T;
    }
}

// ==========================================
// Full-object encryption for IndexedDB storage
// ==========================================

/**
 * Encrypt an ENTIRE object for storage.
 * Returns an object containing only encrypted data. Callers may keep index
 * fields separately when required by Dexie; those fields remain visible.
 */
export async function encryptFullObject<T>(
    obj: T
): Promise<{ __encryptedData: string }> {
    const encrypted = await encryptForStorage(obj);
    return { __encryptedData: encrypted };
}

/**
 * Decrypt a fully encrypted object.
 */
export async function decryptFullObject<T>(
    stored: { __encryptedData?: string } & Partial<T>
): Promise<T> {
    if (!stored.__encryptedData) {
        // Not encrypted, return as-is (legacy data)
        return stored as T;
    }

    return await decryptFromStorage<T>(stored.__encryptedData);
}

/**
 * Encrypt for Dexie storage: keeps syncedAt visible for cache management,
 * everything else is encrypted in __encryptedData.
 */
export async function encryptForDexie<T extends { syncedAt?: Date }>(
    obj: T
): Promise<{ syncedAt: Date; __encryptedData: string }> {
    if (!isDexieCryptoReady()) {
        throw new Error('Offline encryption is not initialized for the active user');
    }
    const syncedAt = obj.syncedAt || new Date();
    const encrypted = await encryptForStorage(obj);
    return { syncedAt, __encryptedData: encrypted };
}

/** Checks that a stored field is an AES-GCM ciphertext envelope, not a legacy plaintext marker. */
export function isEncryptedStorageValue(value: unknown): value is string {
    if (typeof value !== 'string') return false;
    try {
        const parsed = JSON.parse(value);
        return parsed?.__encrypted === true && typeof parsed.iv === 'string' && typeof parsed.data === 'string';
    } catch {
        return false;
    }
}

/**
 * Decrypt from Dexie storage.
 */
export async function decryptFromDexie<T>(
    stored: { syncedAt?: Date; __encryptedData?: string } & Partial<T>
): Promise<T> {
    if (!stored.__encryptedData) {
        throw new Error('Refusing to return an unencrypted offline record');
    }

    return await decryptFromStorage<T>(stored.__encryptedData);
}

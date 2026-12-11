// src/lib/secureOfflineStorage.ts
/**
 * Secure Offline Storage
 * 
 * Provides encrypted storage for sensitive data that shouldn't be
 * stored in plain text in IndexedDB. Uses Web Crypto API under the hood.
 * 
 * Use cases:
 * - Caching sensitive user data
 * - Storing temporary tokens
 * - Caching personal information that needs protection
 * 
 * Note: For high-volume data (clients, tasks, etc.), the regular
 * offlineStore.ts is fine - IndexedDB is already isolated per origin.
 * This is for extra-sensitive data that needs encryption at rest.
 */

import { createCryptoEngine, isWebCryptoAvailable, type CryptoEngine, type EncryptedData } from './webCrypto';

const STORAGE_KEY_PREFIX = 'secure_';

// Lazy-initialized crypto engine
let cryptoEngine: CryptoEngine | null = null;

/**
 * Initialize the crypto engine with a user-specific seed.
 * Should be called on login with the user's ID.
 */
export async function initSecureStorage(userId: string): Promise<void> {
    if (!isWebCryptoAvailable()) {
        console.warn('[SecureStorage] Web Crypto not available');
        return;
    }
    cryptoEngine = await createCryptoEngine(userId);
    console.log('[SecureStorage] Initialized for user');
}

/**
 * Clear the crypto engine on logout.
 */
export function clearSecureStorage(): void {
    cryptoEngine = null;
    // Clear all secure storage items
    if (typeof localStorage !== 'undefined') {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (key?.startsWith(STORAGE_KEY_PREFIX)) {
                keysToRemove.push(key);
            }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
    }
    console.log('[SecureStorage] Cleared');
}

/**
 * Store encrypted data in localStorage.
 */
export async function setSecureItem<T>(key: string, data: T): Promise<void> {
    if (!cryptoEngine) {
        console.warn('[SecureStorage] Not initialized, storing in plain text');
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(STORAGE_KEY_PREFIX + key, JSON.stringify(data));
        }
        return;
    }

    try {
        const encrypted = await cryptoEngine.encrypt(data);
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(STORAGE_KEY_PREFIX + key, JSON.stringify(encrypted));
        }
    } catch (error) {
        console.error('[SecureStorage] Encryption failed:', error);
        throw error;
    }
}

/**
 * Retrieve and decrypt data from localStorage.
 */
export async function getSecureItem<T>(key: string): Promise<T | null> {
    if (typeof localStorage === 'undefined') {
        return null;
    }

    const stored = localStorage.getItem(STORAGE_KEY_PREFIX + key);
    if (!stored) {
        return null;
    }

    try {
        const parsed = JSON.parse(stored);

        // Check if it's encrypted data (has version property)
        if (parsed && typeof parsed === 'object' && 'version' in parsed) {
            if (!cryptoEngine) {
                console.warn('[SecureStorage] Not initialized, cannot decrypt');
                // If version 0 (unencrypted), we can still read it
                if (parsed.version === 0 && parsed.ciphertext) {
                    return JSON.parse(atob(parsed.ciphertext));
                }
                return null;
            }
            return await cryptoEngine.decrypt<T>(parsed as EncryptedData);
        }

        // Plain data (not encrypted)
        return parsed as T;
    } catch (error) {
        console.error('[SecureStorage] Decryption failed:', error);
        return null;
    }
}

/**
 * Remove an item from secure storage.
 */
export function removeSecureItem(key: string): void {
    if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEY_PREFIX + key);
    }
}

/**
 * Check if secure storage is available and initialized.
 */
export function isSecureStorageReady(): boolean {
    return cryptoEngine !== null;
}

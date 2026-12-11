// src/lib/webCrypto.ts
/**
 * Web Crypto API utilities for encrypting/decrypting sensitive data in the browser.
 * 
 * Uses AES-GCM (256-bit) for authenticated encryption.
 * The encryption key is derived from a user-specific seed using PBKDF2.
 * 
 * Usage:
 *   const { encrypt, decrypt } = await createCryptoEngine('user-session-id');
 *   const encrypted = await encrypt({ sensitive: 'data' });
 *   const decrypted = await decrypt(encrypted);
 */

// Check if Web Crypto is available (not available in some environments)
export function isWebCryptoAvailable(): boolean {
    return (
        typeof window !== 'undefined' &&
        typeof window.crypto !== 'undefined' &&
        typeof window.crypto.subtle !== 'undefined'
    );
}

// Configuration
const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12; // 96 bits recommended for AES-GCM
const SALT_LENGTH = 16;
const PBKDF2_ITERATIONS = 100000;

/**
 * Convert ArrayBuffer to Base64 string
 */
function arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

/**
 * Convert Base64 string to ArrayBuffer
 */
function base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer as ArrayBuffer;
}

/**
 * Derive an encryption key from a seed string using PBKDF2
 */
async function deriveKey(seed: string, salt: Uint8Array): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(seed),
        'PBKDF2',
        false,
        ['deriveKey']
    );

    return crypto.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: salt as BufferSource,
            iterations: PBKDF2_ITERATIONS,
            hash: 'SHA-256',
        },
        keyMaterial,
        { name: ALGORITHM, length: KEY_LENGTH },
        false,
        ['encrypt', 'decrypt']
    );
}

export interface EncryptedData {
    /** Base64-encoded ciphertext */
    ciphertext: string;
    /** Base64-encoded IV */
    iv: string;
    /** Base64-encoded salt (for key derivation) */
    salt: string;
    /** Version for future compatibility */
    version: number;
}

export interface CryptoEngine {
    /** Encrypt any JSON-serializable data */
    encrypt: <T>(data: T) => Promise<EncryptedData>;
    /** Decrypt previously encrypted data */
    decrypt: <T>(encrypted: EncryptedData) => Promise<T>;
}

/**
 * Create a crypto engine bound to a specific seed (e.g., user ID or session)
 * 
 * @param seed - A unique string to derive the encryption key from (e.g., userId)
 * @returns Crypto engine with encrypt/decrypt methods
 */
export async function createCryptoEngine(seed: string): Promise<CryptoEngine> {
    if (!isWebCryptoAvailable()) {
        // Fallback for SSR or unsupported browsers: no-op encryption
        console.warn('[WebCrypto] Not available, using passthrough mode');
        return {
            encrypt: async <T>(data: T): Promise<EncryptedData> => ({
                ciphertext: btoa(JSON.stringify(data)),
                iv: '',
                salt: '',
                version: 0, // Version 0 = unencrypted
            }),
            decrypt: async <T>(encrypted: EncryptedData): Promise<T> => {
                if (encrypted.version === 0) {
                    return JSON.parse(atob(encrypted.ciphertext));
                }
                throw new Error('Cannot decrypt: Web Crypto not available');
            },
        };
    }

    return {
        encrypt: async <T>(data: T): Promise<EncryptedData> => {
            const encoder = new TextEncoder();
            const plaintext = encoder.encode(JSON.stringify(data));

            // Generate random salt and IV
            const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
            const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

            // Derive key from seed and salt
            const key = await deriveKey(seed, salt);

            // Encrypt
            const ciphertext = await crypto.subtle.encrypt(
                { name: ALGORITHM, iv },
                key,
                plaintext
            );

            return {
                ciphertext: arrayBufferToBase64(ciphertext),
                iv: arrayBufferToBase64(iv.buffer),
                salt: arrayBufferToBase64(salt.buffer),
                version: 1,
            };
        },

        decrypt: async <T>(encrypted: EncryptedData): Promise<T> => {
            // Handle unencrypted data (version 0)
            if (encrypted.version === 0) {
                return JSON.parse(atob(encrypted.ciphertext));
            }

            const salt = new Uint8Array(base64ToArrayBuffer(encrypted.salt));
            const iv = new Uint8Array(base64ToArrayBuffer(encrypted.iv));
            const ciphertext = base64ToArrayBuffer(encrypted.ciphertext);

            // Derive the same key
            const key = await deriveKey(seed, salt);

            // Decrypt
            const plaintext = await crypto.subtle.decrypt(
                { name: ALGORITHM, iv },
                key,
                ciphertext
            );

            const decoder = new TextDecoder();
            return JSON.parse(decoder.decode(plaintext));
        },
    };
}

// ============================================================================
// Convenience functions for simple use cases
// ============================================================================

// Cached engine for the current session
let cachedEngine: CryptoEngine | null = null;
let cachedSeed: string | null = null;

/**
 * Get or create a crypto engine for the current session
 */
export async function getCryptoEngine(seed: string): Promise<CryptoEngine> {
    if (cachedEngine && cachedSeed === seed) {
        return cachedEngine;
    }
    cachedEngine = await createCryptoEngine(seed);
    cachedSeed = seed;
    return cachedEngine;
}

/**
 * Quick encrypt function (creates engine per call if not cached)
 */
export async function encryptData<T>(data: T, seed: string): Promise<EncryptedData> {
    const engine = await getCryptoEngine(seed);
    return engine.encrypt(data);
}

/**
 * Quick decrypt function (creates engine per call if not cached)
 */
export async function decryptData<T>(encrypted: EncryptedData, seed: string): Promise<T> {
    const engine = await getCryptoEngine(seed);
    return engine.decrypt(encrypted);
}

// src/lib/totp.ts
import * as OTPAuth from "otpauth";
import * as QRCode from "qrcode";
import { decryptTotpSecret } from "@/lib/totpSecret";

const APP_NAME = "Alphafitv2";

/**
 * Generate a new TOTP secret for a user
 */
export function generateTOTPSecret(email: string): { secret: string; uri: string } {
    const totp = new OTPAuth.TOTP({
        issuer: APP_NAME,
        label: email,
        algorithm: "SHA1",
        digits: 6,
        period: 30,
    });

    return {
        secret: totp.secret.base32,
        uri: totp.toString(),
    };
}

/**
 * Generate QR code data URL from TOTP URI
 */
export async function generateQRCode(uri: string): Promise<string> {
    return QRCode.toDataURL(uri, {
        width: 200,
        margin: 2,
        color: {
            dark: "#000000",
            light: "#FFFFFF",
        },
    });
}

/**
 * Verify a TOTP code against a secret
 */
export function verifyTOTP(secret: string, token: string): boolean {
    const plaintextSecret = decryptTotpSecret(secret);
    const totp = new OTPAuth.TOTP({
        issuer: APP_NAME,
        algorithm: "SHA1",
        digits: 6,
        period: 30,
        secret: OTPAuth.Secret.fromBase32(plaintextSecret),
    });

    // Allow 1 period before/after for clock drift
    const delta = totp.validate({ token, window: 1 });

    return delta !== null;
}

/** Return the matching 30-second TOTP counter for server-side replay protection. */
export function getValidatedTOTPTimeStep(
    secret: string,
    token: string,
    timestamp = Date.now(),
): bigint | null {
    if (!/^\d{6}$/.test(token)) return null;

    const plaintextSecret = decryptTotpSecret(secret);
    const totp = new OTPAuth.TOTP({
        issuer: APP_NAME,
        algorithm: "SHA1",
        digits: 6,
        period: 30,
        secret: OTPAuth.Secret.fromBase32(plaintextSecret),
    });

    const delta = totp.validate({ token, timestamp, window: 1 });
    if (delta === null) return null;

    return BigInt(Math.floor(timestamp / (totp.period * 1000)) + delta);
}

/**
 * Create a TOTP instance from a secret
 */
export function createTOTP(email: string, secret: string): OTPAuth.TOTP {
    return new OTPAuth.TOTP({
        issuer: APP_NAME,
        label: email,
        algorithm: "SHA1",
        digits: 6,
        period: 30,
        secret: OTPAuth.Secret.fromBase32(secret),
    });
}

import { describe, it, expect } from 'vitest';
import { generateTOTPSecret, verifyTOTP, createTOTP, generateQRCode } from '@/lib/totp';
import * as OTPAuth from 'otpauth';

process.env.TWO_FACTOR_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');

describe('TOTP Service', () => {
    describe('generateTOTPSecret', () => {
        it('should generate a valid secret and URI', () => {
            const email = 'test@example.com';
            const result = generateTOTPSecret(email);

            expect(result.secret).toBeDefined();
            expect(typeof result.secret).toBe('string');
            expect(result.secret.length).toBeGreaterThan(10); // Base32 secrets are usually long

            expect(result.uri).toBeDefined();
            expect(result.uri).toContain('otpauth://totp/');
            // otpauth URI encodes the label
            expect(result.uri).toContain(encodeURIComponent(email));
            expect(result.uri).toContain('Alphafitv2');
        });
    });

    describe('verifyTOTP', () => {
        it('should return true for a valid token', () => {
            // Generate a real secret using the library itself to ensure compatibility
            const secret = new OTPAuth.Secret({ size: 20 }).base32;
            const totp = new OTPAuth.TOTP({
                algorithm: 'SHA1',
                digits: 6,
                period: 30,
                secret: OTPAuth.Secret.fromBase32(secret)
            });

            const token = totp.generate();
            const isValid = verifyTOTP(secret, token);

            expect(isValid).toBe(true);
        });

        it('should return false for an invalid token', () => {
            const secret = new OTPAuth.Secret({ size: 20 }).base32;
            const isValid = verifyTOTP(secret, '000000'); // Assuming this isn't the lucky collision
            expect(isValid).toBe(false);
        });
    });

    describe('createTOTP', () => {
        it('should create a configured TOTP instance', () => {
            const secret = 'JBSWY3DPEHPK3PXP'; // 'Hello' in base32
            const email = 'user@test.com';
            const totp = createTOTP(email, secret);

            expect(totp).toBeInstanceOf(OTPAuth.TOTP);
            expect(totp.issuer).toBe('Alphafitv2');
            expect(totp.label).toBe(email);
        });
    });

    describe('generateQRCode', () => {
        it('should generate a data URL', async () => {
            const uri = 'otpauth://totp/Alphafitv2:test@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Alphafitv2';
            const result = await generateQRCode(uri);

            expect(result).toBeDefined();
            expect(result).toMatch(/^data:image\/png;base64,/); // QRCode returns png data url by default
        });
    });
});

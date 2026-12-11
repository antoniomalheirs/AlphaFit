import { describe, it, expect } from "vitest";
import { validatePasswordStrength } from "@/lib/passwordPolicy";

describe("Password Policy - Advanced Cases", () => {
    describe("Edge cases", () => {
        it("should reject password with only spaces", () => {
            const result = validatePasswordStrength("        ");
            expect(result.valid).toBe(false);
        });

        it("should reject password that is exactly minimum length but weak", () => {
            const result = validatePasswordStrength("1234567");
            expect(result.valid).toBe(false);
        });

        it("should accept strong password with special characters", () => {
            const result = validatePasswordStrength("Str0ng!P@ssw0rd#2024");
            expect(result.valid).toBe(true);
        });

        it("should reject password with common patterns", () => {
            const commonPasswords = ["password123", "123456789", "qwerty123"];

            commonPasswords.forEach(pwd => {
                const result = validatePasswordStrength(pwd);
                // These don't have special chars, so should be invalid
                expect(result.valid).toBe(false);
            });
        });

        it("should handle unicode characters", () => {
            const result = validatePasswordStrength("Ñoñó123!Pwd");
            expect(result.valid).toBe(true);
        });

        it("should handle passwords without special characters", () => {
            const passwords = ["abcdefgh1", "12345678A", "ABCDEFGH1"];

            passwords.forEach(pwd => {
                const result = validatePasswordStrength(pwd);
                // Should reject - no special characters
                expect(result.valid).toBe(false);
            });
        });
    });

    describe("Boundary conditions", () => {
        it("should handle very long passwords", () => {
            const longPassword = "VeryL0ng!Password" + "a".repeat(100);
            const result = validatePasswordStrength(longPassword);
            expect(result.valid).toBe(false);
            expect(result.reasons).toContain("A senha deve ter no máximo 72 bytes em UTF-8.");
        });

        it("should handle exactly minimum requirements", () => {
            const result = validatePasswordStrength("Aa1!bcde");
            expect(result.valid).toBe(true);
        });
    });
});

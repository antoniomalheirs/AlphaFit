import { describe, it, expect } from "vitest";
import { validatePasswordStrength } from "./passwordPolicy";

describe("Password Policy", () => {
    it("should validate a strong password", () => {
        const result = validatePasswordStrength("Strong@123");
        expect(result.valid).toBe(true);
        expect(result.reasons).toHaveLength(0);
    });

    it("should fail if password is too short", () => {
        const result = validatePasswordStrength("Ab@1");
        expect(result.valid).toBe(false);
        expect(result.reasons).toContain("A senha deve ter pelo menos 8 caracteres.");
    });

    it("should fail if missing uppercase or lowercase letters", () => {
        // Missing letter check in current implementation is generic /[A-Za-z]/
        // Let's test what current implementation actually checks.
        // Code: if (!/[A-Za-z]/.test(password))

        const result = validatePasswordStrength("123456@#");
        expect(result.valid).toBe(false);
        expect(result.reasons).toContain("Inclua pelo menos uma letra (a-z ou A-Z).");
    });

    it("should fail if missing numbers", () => {
        const result = validatePasswordStrength("StrongPassword!");
        expect(result.valid).toBe(false);
        expect(result.reasons).toContain("Inclua pelo menos um número.");
    });

    it("should fail if missing special characters", () => {
        const result = validatePasswordStrength("StrongPassword123");
        expect(result.valid).toBe(false);
        expect(result.reasons).toContain("Inclua pelo menos um caractere especial.");
    });

    it("should handle empty passwords", () => {
        const result = validatePasswordStrength("");
        expect(result.valid).toBe(false);
    });
});

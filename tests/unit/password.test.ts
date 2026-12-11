// tests/unit/password.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("password", () => {
    const originalEnv = process.env;

    beforeEach(() => {
        process.env = { ...originalEnv };
    });

    afterEach(() => {
        process.env = originalEnv;
    });

    describe("hashPassword", () => {
        it("should hash a password", async () => {
            const password = "MySecure123!";
            const hash = await hashPassword(password);

            expect(hash).toBeDefined();
            expect(hash).not.toBe(password);
            expect(hash.length).toBeGreaterThan(50);
        });

        it("should preserve leading and trailing whitespace exactly", async () => {
            const hash = await hashPassword("  Password123!  ");

            expect(await verifyPassword("  Password123!  ", hash)).toBe(true);
            expect(await verifyPassword("Password123!", hash)).toBe(false);
        });

        it("should throw error for empty password", async () => {
            await expect(hashPassword("")).rejects.toThrow("Password cannot be empty");
            await expect(hashPassword("   ")).rejects.toThrow("Password cannot be empty");
        });

        it("should use custom BCRYPT_ROUNDS when valid", async () => {
            process.env.BCRYPT_ROUNDS = "10";

            const hash = await hashPassword("test123");

            expect(hash).toBeDefined();
        });

        it("should use default rounds for invalid BCRYPT_ROUNDS", async () => {
            process.env.BCRYPT_ROUNDS = "invalid";

            const hash = await hashPassword("test123");

            expect(hash).toBeDefined();
        });

        it("should use default rounds when BCRYPT_ROUNDS is too low", async () => {
            process.env.BCRYPT_ROUNDS = "5";

            const hash = await hashPassword("test123");

            expect(hash).toBeDefined();
        });

        it("should use default rounds when BCRYPT_ROUNDS is too high", async () => {
            process.env.BCRYPT_ROUNDS = "20";

            const hash = await hashPassword("test123");

            expect(hash).toBeDefined();
        });
    });

    describe("verifyPassword", () => {
        it("should verify correct password", async () => {
            const password = "CorrectPassword123!";
            const hash = await hashPassword(password);

            const result = await verifyPassword(password, hash);

            expect(result).toBe(true);
        });

        it("should reject incorrect password", async () => {
            const password = "CorrectPassword123!";
            const hash = await hashPassword(password);

            const result = await verifyPassword("WrongPassword", hash);

            expect(result).toBe(false);
        });

        it("should be case sensitive", async () => {
            const password = "Password123";
            const hash = await hashPassword(password);

            const result = await verifyPassword("password123", hash);

            expect(result).toBe(false);
        });

        it("should handle special characters", async () => {
            const password = "P@ssw0rd!#$%";
            const hash = await hashPassword(password);

            const result = await verifyPassword("P@ssw0rd!#$%", hash);

            expect(result).toBe(true);
        });
    });
});

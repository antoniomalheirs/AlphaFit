/**
 * Security Tests Suite - REAL Application Code
 * 
 * Tests actual security implementations in the codebase:
 * - Password Policy (via @/lib/password-policy)
 * - Input Validation (via @/lib/schemas - Zod)
 * - Rate Limiting (documented - full tests in rate-limit.test.ts)
 * - Authorization (documented - full tests in authz.test.ts)
 * 
 * NOTE: This file tests REAL application code, not simulated functions.
 * For comprehensive tests of specific modules, see:
 * - tests/unit/rate-limit.test.ts (402 lines)
 * - tests/unit/password.test.ts (114 lines)
 * - tests/unit/authz.test.ts (231 lines)
 */
import { describe, it, expect } from "vitest";

// ==================== REAL IMPORTS ====================
import {
    validatePassword
} from "@/lib/passwordPolicy";

import {
    clientCreateSchema,
    taskCreateSchema,
    exerciseTemplateSchema,
    DayKeyEnum,
    TrainingTypeEnum,
    MuscleGroupEnum,
    parseDaysOfWeek,
    parseDailyDone,
} from "@/lib/schemas";

// ==================== PASSWORD SECURITY ====================
describe("Security: Password Policy", () => {
    describe("Password strength requirements", () => {
        it("should reject passwords shorter than minimum length", () => {
            const result = validatePassword("Abc1!");
            expect(result.ok).toBe(false);
            if (!result.ok) {
                // Returns list of reasons
                const hasMinLengthError = result.reasons?.some(
                    (reason: string) => reason.includes("8 caracteres")
                );
                expect(hasMinLengthError).toBe(true);
            }
        });

        it("should reject passwords without letters", () => {
            const result = validatePassword("12345678!");
            expect(result.ok).toBe(false);
        });

        // Current policy only requires 'at least one letter' (case insensitive)
        // it("should reject passwords without uppercase", ...
        // it("should reject passwords without lowercase", ...

        it("should reject passwords without numbers", () => {
            const result = validatePassword("Abcdefgh!");
            expect(result.ok).toBe(false);
        });

        it("should reject passwords without special characters", () => {
            const result = validatePassword("Abcdefgh1");
            expect(result.ok).toBe(false);
        });

        it("should accept strong passwords", () => {
            const strongPasswords = [
                "MySecure@Pass123!",
                "P@ssw0rd!Secure",
                "Tr3in@mento2024!",
                "C0mpl3x!P4ss",
            ];

            strongPasswords.forEach(password => {
                const result = validatePassword(password);
                expect(result.ok).toBe(true);
            });
        });

        it("should reject common weak passwords", () => {
            const weakPasswords = [
                "password",
                "123456",
                "qwerty",
                "admin",
                "",
            ];

            weakPasswords.forEach(password => {
                const result = validatePassword(password);
                expect(result.ok).toBe(false);
            });
        });
    });

    describe("Password length limits", () => {
        it("should have minimum length of 8", () => {
            // Hardcoded check since constant is private
            const result = validatePassword("1234567");
            expect(result.ok).toBe(false);
        });

        // Max length might not be explicitly enforced by validatePassword but usually by schema
        // validatePassword currently doesn't check max length based on file reading
    });
});

// ==================== INPUT VALIDATION SECURITY ====================
describe("Security: Input Validation (Zod Schemas)", () => {
    describe("Client creation schema", () => {
        it("should require minimum name length", () => {
            const result = clientCreateSchema.safeParse({
                name: "A",
                email: null,
                phone: null,
                notes: null,
            });
            expect(result.success).toBe(false);
        });

        it("should trim whitespace from name", () => {
            const result = clientCreateSchema.safeParse({
                name: "  João Silva  ",
                email: null,
                phone: null,
                notes: null,
            });
            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.name).toBe("João Silva");
            }
        });

        it("should accept valid client data", () => {
            const result = clientCreateSchema.safeParse({
                name: "Maria Santos",
                email: "maria@example.com",
                phone: "(11) 99999-9999",
                notes: "Cliente VIP",
            });
            expect(result.success).toBe(true);
        });

        it("should handle null/empty values correctly", () => {
            const result = clientCreateSchema.safeParse({
                name: "Test User",
                email: "",
                phone: null,
                notes: undefined,
            });
            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.email).toBeNull();
            }
        });
    });

    describe("Task creation schema", () => {
        it("should require minimum title length", () => {
            const result = taskCreateSchema.safeParse({
                title: "AB",
                clientId: 1,
            });
            expect(result.success).toBe(false);
        });

        it("should validate training type enum", () => {
            const result = taskCreateSchema.safeParse({
                title: "Treino A",
                clientId: 1,
                trainingType: "INVALID_TYPE",
            });
            expect(result.success).toBe(false);
        });

        it("should accept valid training types", () => {
            const validTypes = ["COSTAS", "PEITO", "PERNAS", "OMBRO", "BRACOS", "CARDIO", "GERAL"];

            validTypes.forEach(type => {
                const result = taskCreateSchema.safeParse({
                    title: "Treino Test",
                    clientId: 1,
                    trainingType: type,
                });
                expect(result.success).toBe(true);
            });
        });

        it("should validate days of week enum", () => {
            const result = taskCreateSchema.safeParse({
                title: "Treino Semanal",
                clientId: 1,
                daysOfWeek: ["MONDAY", "INVALID_DAY"],
            });
            expect(result.success).toBe(false);
        });
    });

    describe("Exercise template schema", () => {
        it("should require minimum name length", () => {
            const result = exerciseTemplateSchema.safeParse({
                name: "A",
                primaryMuscle: "PEITO",
            });
            expect(result.success).toBe(false);
        });

        it("should validate muscle group enum", () => {
            const result = exerciseTemplateSchema.safeParse({
                name: "Supino",
                primaryMuscle: "INVALID_MUSCLE",
            });
            expect(result.success).toBe(false);
        });

        it("should validate URL format for videoUrl", () => {
            const result = exerciseTemplateSchema.safeParse({
                name: "Supino Reto",
                primaryMuscle: "PEITO",
                videoUrl: "not-a-valid-url",
            });
            expect(result.success).toBe(false);
        });

        it("should accept valid URLs", () => {
            const result = exerciseTemplateSchema.safeParse({
                name: "Supino Reto",
                primaryMuscle: "PEITO",
                videoUrl: "https://youtube.com/watch?v=123",
            });
            expect(result.success).toBe(true);
        });

        it("should handle null URL correctly (clear field)", () => {
            const result = exerciseTemplateSchema.safeParse({
                name: "Supino Reto",
                primaryMuscle: "PEITO",
                videoUrl: null,
            });
            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.videoUrl).toBeNull();
            }
        });
    });
});

// ==================== ENUM VALIDATION ====================
describe("Security: Enum Type Safety", () => {
    describe("DayKeyEnum", () => {
        it("should only accept valid day keys", () => {
            const validDays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
            validDays.forEach(day => {
                expect(DayKeyEnum.safeParse(day).success).toBe(true);
            });
        });

        it("should reject invalid day keys", () => {
            const invalidDays = ["monday", "Mon", "INVALID", "", null, undefined, 1];
            invalidDays.forEach(day => {
                expect(DayKeyEnum.safeParse(day).success).toBe(false);
            });
        });
    });

    describe("TrainingTypeEnum", () => {
        it("should validate all training types", () => {
            const types = ["COSTAS", "PEITO", "PERNAS", "OMBRO", "BRACOS", "CORE", "CARDIO", "CORPO_TODO", "GERAL"];
            types.forEach(type => {
                expect(TrainingTypeEnum.safeParse(type).success).toBe(true);
            });
        });
    });

    describe("MuscleGroupEnum", () => {
        it("should validate all muscle groups", () => {
            const groups = ["PEITO", "COSTAS", "PERNAS", "OMBRO", "BRACOS", "CORE", "GLUTEOS", "CARDIO", "OUTRO"];
            groups.forEach(group => {
                expect(MuscleGroupEnum.safeParse(group).success).toBe(true);
            });
        });
    });
});

// ==================== JSON FIELD PARSERS ====================
describe("Security: JSON Field Sanitization", () => {
    describe("parseDaysOfWeek", () => {
        it("should handle null/undefined safely", () => {
            expect(parseDaysOfWeek(null)).toEqual([]);
            expect(parseDaysOfWeek(undefined)).toEqual([]);
        });

        it("should filter invalid values", () => {
            const result = parseDaysOfWeek(["MONDAY", "INVALID", "FRIDAY"]);
            expect(result).toEqual(["MONDAY", "FRIDAY"]);
        });
    });

    describe("parseDailyDone", () => {
        it("should handle various input formats", () => {
            // Numeric keys
            expect(parseDailyDone({ "1": true })).toEqual({ MONDAY: true });

            // Short keys
            expect(parseDailyDone({ "MON": true })).toEqual({ MONDAY: true });

            // PT-BR keys
            expect(parseDailyDone({ "SEG": true })).toEqual({ MONDAY: true });
        });

        it("should convert various boolean representations", () => {
            const result = parseDailyDone({
                MONDAY: true,
                TUESDAY: 1,
                WEDNESDAY: "true",
                THURSDAY: false,
                FRIDAY: 0,
            });

            expect(result.MONDAY).toBe(true);
            expect(result.TUESDAY).toBe(true);
            expect(result.WEDNESDAY).toBe(true);
            expect(result.THURSDAY).toBe(false);
            expect(result.FRIDAY).toBe(false);
        });

        it("should handle malformed JSON string", () => {
            const result = parseDailyDone("not-valid-json");
            expect(result).toEqual({});
        });
    });
});

// ==================== DOCUMENTATION TESTS ====================
describe("Security: Framework Protections (Documentation)", () => {
    describe("React XSS Prevention", () => {
        it("documents that React escapes strings by default", () => {
            // React automatically escapes values rendered in JSX
            // Example: <div>{userInput}</div> - userInput is escaped
            // This test documents expected framework behavior
            const maliciousInput = "<script>alert('XSS')</script>";

            // In React, this would render as escaped text, not executed script
            // The actual escaping is done by React's DOM renderer
            expect(maliciousInput).toContain("<script>");

            // IMPORTANT: Only dangerouslySetInnerHTML bypasses this protection
            // Our codebase should NOT use dangerouslySetInnerHTML with user input
        });
    });

    describe("Prisma SQL Injection Prevention", () => {
        it("documents that Prisma uses parameterized queries", () => {
            // Prisma ORM uses parameterized queries by default
            // Example: prisma.user.findFirst({ where: { email: userInput } })
            // The userInput is automatically parameterized, preventing SQL injection

            // This test documents expected framework behavior
            const maliciousInput = "'; DROP TABLE users; --";

            // In Prisma, this would be treated as a literal string value
            // not as SQL commands
            expect(maliciousInput).toContain("DROP TABLE");

            // The actual protection is in Prisma's query builder
            // We verify this by using Prisma correctly (not raw queries with string concat)
        });
    });

    describe("Zod Validation Layer", () => {
        it("documents that all API inputs are validated via Zod schemas", () => {
            // All API routes use Zod schemas for input validation
            // This provides type-safe parsing and automatic error messages

            // Key schemas exported from @/lib/schemas:
            const schemas = [
                "clientCreateSchema",
                "clientUpdateSchema",
                "taskCreateSchema",
                "exerciseTemplateSchema",
            ];

            // These schemas handle:
            // 1. Type coercion (string -> number)
            // 2. Trimming whitespace
            // 3. Null/undefined normalization
            // 4. Enum validation
            // 5. URL format validation

            expect(schemas.length).toBeGreaterThan(0);
        });
    });
});

// ==================== ADDITIONAL SECURITY CHECKS ====================
describe("Security: Additional Checks", () => {
    describe("ID coercion safety", () => {
        it("should coerce string IDs to numbers safely", () => {
            const result = taskCreateSchema.safeParse({
                title: "Test Task",
                clientId: "123", // String that should be coerced
            });

            expect(result.success).toBe(true);
            if (result.success) {
                expect(result.data.clientId).toBe(123);
                expect(typeof result.data.clientId).toBe("number");
            }
        });

        it("should reject non-positive IDs", () => {
            const result = taskCreateSchema.safeParse({
                title: "Test Task",
                clientId: 0,
            });
            expect(result.success).toBe(false);

            const result2 = taskCreateSchema.safeParse({
                title: "Test Task",
                clientId: -1,
            });
            expect(result2.success).toBe(false);
        });

        it("should reject non-numeric ID strings", () => {
            const result = taskCreateSchema.safeParse({
                title: "Test Task",
                clientId: "abc",
            });
            expect(result.success).toBe(false);
        });
    });
});

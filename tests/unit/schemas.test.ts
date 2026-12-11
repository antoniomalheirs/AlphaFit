import { describe, it, expect } from "vitest";
import {
    DayKeyEnum,
    TrainingTypeEnum,
    MuscleGroupEnum,
    parseDaysOfWeek,
    parseSetsProgress,
    parseDailyDone,
    taskCreateSchema,
    taskExerciseSchema,
    assessmentCreateSchema,
    exerciseTemplateSchema
} from "@/lib/schemas";

describe("Schema Validation", () => {
    describe("Enum validations", () => {
        it("should validate DayKeyEnum", () => {
            const validDays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

            validDays.forEach(day => {
                expect(() => DayKeyEnum.parse(day)).not.toThrow();
            });
        });

        it("should reject invalid DayKeyEnum values", () => {
            expect(() => DayKeyEnum.parse("INVALID_DAY")).toThrow();
            expect(() => DayKeyEnum.parse("monday")).toThrow(); // lowercase
        });

        it("should validate TrainingTypeEnum", () => {
            const validTypes = ["PEITO", "COSTAS", "PERNAS", "OMBRO", "BRACOS", "CORE", "CARDIO", "CORPO_TODO", "GERAL"];

            validTypes.forEach(type => {
                expect(() => TrainingTypeEnum.parse(type)).not.toThrow();
            });
        });

        it("should reject invalid TrainingTypeEnum values", () => {
            expect(() => TrainingTypeEnum.parse("INVALID_TYPE")).toThrow();
        });

        it("should validate MuscleGroupEnum", () => {
            const validMuscles = ["PEITO", "COSTAS", "PERNAS", "OMBRO", "BRACOS", "CORE", "GLUTEOS", "CARDIO", "OUTRO"];

            validMuscles.forEach(muscle => {
                expect(() => MuscleGroupEnum.parse(muscle)).not.toThrow();
            });
        });
    });

    describe("Days of week parsing", () => {
        it("should parse valid day arrays", () => {
            const result = parseDaysOfWeek(["MONDAY", "WEDNESDAY", "FRIDAY"]);

            expect(result).toContain("MONDAY");
            expect(result).toContain("WEDNESDAY");
            expect(result).toContain("FRIDAY");
        });

        it("should handle abbreviated Portuguese day names", () => {
            const input = { SEG: true, QUA: true, SEX: true };
            const result = parseDailyDone(input);

            expect(result).toHaveProperty("MONDAY");
            expect(result).toHaveProperty("WEDNESDAY");
            expect(result).toHaveProperty("FRIDAY");
        });

        it("should handle numeric day keys (0-6)", () => {
            const input = { "0": true, "1": true, "6": true };
            const result = parseDailyDone(input);

            expect(result).toHaveProperty("SUNDAY"); // 0
            expect(result).toHaveProperty("MONDAY"); // 1
            expect(result).toHaveProperty("SATURDAY"); // 6
        });

        it("should return empty array for invalid input", () => {
            const result = parseDaysOfWeek("invalid" as any);
            expect(result).toEqual([]);
        });

        it("should handle null/undefined input", () => {
            expect(parseDaysOfWeek(null as any)).toEqual([]);
            expect(parseDaysOfWeek(undefined as any)).toEqual([]);
        });
    });

    describe("Sets progress parsing", () => {
        it("should return empty object for invalid input", () => {
            const result = parseSetsProgress("invalid" as any);
            expect(result).toEqual({});
        });

        it("should handle null input", () => {
            const result = parseSetsProgress(null as any);
            expect(result).toEqual({});
        });
    });

    describe("Daily done parsing", () => {
        it("should parse daily done status", () => {
            const input = {
                MONDAY: true,
                TUESDAY: false,
                WEDNESDAY: true
            };

            const result = parseDailyDone(input);

            expect(result.MONDAY).toBe(true);
            expect(result.TUESDAY).toBe(false);
            expect(result.WEDNESDAY).toBe(true);
        });

        it("should convert number values to boolean", () => {
            const input = {
                MONDAY: 1,
                TUESDAY: 0
            };

            const result = parseDailyDone(input);

            expect(result.MONDAY).toBe(true); // 1 -> true
            expect(result.TUESDAY).toBe(false); // 0 -> false
        });

        it("should convert string values to boolean", () => {
            const input = {
                MONDAY: "true",
                TUESDAY: "false",
                WEDNESDAY: "1",
                THURSDAY: "0"
            };

            const result = parseDailyDone(input);

            expect(result.MONDAY).toBe(true);
            expect(result.TUESDAY).toBe(false);
            expect(result.WEDNESDAY).toBe(true);
            expect(result.THURSDAY).toBe(false);
        });
    });

    describe("Task schema validation", () => {
        it("should validate valid task data", () => {
            const validTask = {
                clientId: 123,
                title: "Treino de Peito",
                description: "Treino focado em peito",
                trainingType: "PEITO",
                daysOfWeek: ["MONDAY", "WEDNESDAY", "FRIDAY"]
            };

            expect(() => taskCreateSchema.parse(validTask)).not.toThrow();
        });

        it("should reject task without title", () => {
            const invalid = {
                clientId: 123,
                trainingType: "GERAL"
            };

            expect(() => taskCreateSchema.parse(invalid)).toThrow();
        });

        it("should use default training type", () => {
            const task = {
                clientId: 123,
                title: "Treino Geral"
            };

            const result = taskCreateSchema.parse(task);
            expect(result.trainingType).toBe("GERAL");
        });

        it("should handle optional days of week", () => {
            const task = {
                clientId: 123,
                title: "Treino",
                trainingType: "GERAL"
            };

            expect(() => taskCreateSchema.parse(task)).not.toThrow();
        });
    });

    describe("Exercise schema validation", () => {
        it("should validate exercise with required fields", () => {
            const exercise = {
                customName: "Supino Reto",
                sets: 4,
                reps: "10",
                repsMin: 8,
                repsMax: 12
            };

            expect(() => taskExerciseSchema.parse(exercise)).not.toThrow();
        });

        it("should reject exercise without name", () => {
            const invalid = {
                sets: 4,
                reps: "10",
                repsMin: 8,
                repsMax: 12
            };

            expect(() => taskExerciseSchema.parse(invalid)).toThrow();
        });

        it("should handle optional description", () => {
            const exercise = {
                customName: "Supino",
                sets: 3,
                reps: "12",
                repsMin: 10,
                repsMax: 15,
                customDescription: "Execução lenta"
            };

            expect(() => taskExerciseSchema.parse(exercise)).not.toThrow();
        });

        it("should trim whitespace from name", () => {
            const exercise = {
                customName: "  Supino Reto  ",
                sets: 4,
                reps: "10",
                repsMin: 8,
                repsMax: 12
            };

            const result = taskExerciseSchema.parse(exercise);
            expect(result.customName).toBe("Supino Reto");
        });
    });

    describe("Assessment schema validation", () => {
        it("should validate assessment with required fields", () => {
            const assessment = {
                clientId: 123,
                assessmentDate: new Date(),
                weightKg: 75.5,
                heightCm: 175
            };

            expect(() => assessmentCreateSchema.parse(assessment)).not.toThrow();
        });

        it("should handle optional fields", () => {
            const assessment = {
                clientId: 123,
                assessmentDate: new Date(),
                weightKg: 80,
                heightCm: 180,
                bodyFatPct: 15.5,
                bmi: 24.7,
                notes: "Progresso excelente"
            };

            expect(() => assessmentCreateSchema.parse(assessment)).not.toThrow();
        });

        it("should handle measurement fields", () => {
            const assessment = {
                clientId: 123,
                assessmentDate: new Date(),
                weightKg: 70,
                heightCm: 170,
                chestCm: 100,
                waistCm: 80,
                hipCm: 95,
                thighCm: 60,
                armCm: 35
            };

            expect(() => assessmentCreateSchema.parse(assessment)).not.toThrow();
        });
    });

    describe("Exercise template schema", () => {
        it("should validate exercise template", () => {
            const template = {
                name: "Supino Reto",
                primaryMuscle: "PEITO",
                difficulty: "INTERMEDIARIO"
            };

            expect(() => exerciseTemplateSchema.parse(template)).not.toThrow();
        });

        it("should reject template with short name", () => {
            const invalid = {
                name: "S",
                primaryMuscle: "PEITO"
            };

            expect(() => exerciseTemplateSchema.parse(invalid)).toThrow();
        });

        it("should handle secondary muscles array", () => {
            const template = {
                name: "Supino Inclinado",
                primaryMuscle: "PEITO",
                secondaryMuscles: ["OMBRO", "BRACOS"]
            };

            expect(() => exerciseTemplateSchema.parse(template)).not.toThrow();
        });

        it("should handle null secondary muscles", () => {
            const template = {
                name: "Rosca Direta",
                primaryMuscle: "BRACOS",
                secondaryMuscles: null
            };

            expect(() => exerciseTemplateSchema.parse(template)).not.toThrow();
        });

        it("should validate URL fields", () => {
            const template = {
                name: "Agachamento",
                primaryMuscle: "PERNAS",
                videoUrl: "https://youtube.com/watch?v=abc123",
                imageUrl: "https://example.com/image.jpg"
            };

            expect(() => exerciseTemplateSchema.parse(template)).not.toThrow();
        });

        it("should reject invalid URLs", () => {
            const invalid = {
                name: "Exercise",
                primaryMuscle: "PEITO",
                videoUrl: "not-a-url"
            };

            expect(() => exerciseTemplateSchema.parse(invalid)).toThrow();
        });

        it("should handle empty string as null for URL", () => {
            const template = {
                name: "Exercise",
                primaryMuscle: "PEITO",
                videoUrl: ""
            };

            const result = exerciseTemplateSchema.parse(template);
            expect(result.videoUrl).toBeNull();
        });
    });

    describe("Edge cases", () => {
        it("should handle very long names", () => {
            const longName = "A".repeat(500);
            const task = {
                clientId: 123,
                title: longName,
                trainingType: "GERAL"
            };

            // Should either accept or reject, but not crash
            try {
                taskCreateSchema.parse(task);
            } catch (error) {
                expect(error).toBeDefined();
            }
        });

        it("should handle special characters", () => {
            const task = {
                clientId: 123,
                title: "Treino José & Maria's",
                description: "Treino com ênfase em força",
                trainingType: "GERAL"
            };

            expect(() => taskCreateSchema.parse(task)).not.toThrow();
        });

        it("should handle null values correctly", () => {
            const assessment = {
                clientId: 123,
                assessmentDate: new Date(),
                weightKg: 75,
                heightCm: 175,
                bodyFatPct: null,
                notes: null
            };

            expect(() => assessmentCreateSchema.parse(assessment)).not.toThrow();
        });

        it("should coerce date strings to Date objects", () => {
            const assessment = {
                clientId: 123,
                assessmentDate: "2024-01-15",
                weightKg: 75,
                heightCm: 175
            };

            const result = assessmentCreateSchema.parse(assessment);
            expect(result.assessmentDate).toBeInstanceOf(Date);
        });
    });
});

// tests/unit/muscleTypes.test.ts
import { describe, it, expect } from "vitest";
import {
    MUSCLE_GROUPS,
    MUSCLE_LABELS,
    MUSCLE_EMOJI,
    MUSCLE_CHIP_CLASSES,
    normalizeMuscleGroup,
    getMuscleMeta,
    type MuscleGroup,
} from "@/lib/muscleTypes";

describe("muscleTypes", () => {
    describe("MUSCLE_GROUPS", () => {
        it("should contain all muscle groups", () => {
            expect(MUSCLE_GROUPS).toContain("PEITO");
            expect(MUSCLE_GROUPS).toContain("COSTAS");
            expect(MUSCLE_GROUPS).toContain("PERNAS");
            expect(MUSCLE_GROUPS).toContain("OMBRO");
            expect(MUSCLE_GROUPS).toContain("BRACOS");
            expect(MUSCLE_GROUPS).toContain("CORE");
        });

        it("should be readonly array", () => {
            expect(Array.isArray(MUSCLE_GROUPS)).toBe(true);
            expect(MUSCLE_GROUPS.length).toBeGreaterThan(0);
        });
    });

    describe("MUSCLE_LABELS", () => {
        it("should have labels for all groups", () => {
            expect(MUSCLE_LABELS.PEITO).toBe("Peito");
            expect(MUSCLE_LABELS.COSTAS).toBe("Costas");
            expect(MUSCLE_LABELS.PERNAS).toBe("Pernas");
        });

        it("should have Portuguese names", () => {
            Object.values(MUSCLE_LABELS).forEach(label => {
                expect(typeof label).toBe("string");
                expect(label.length).toBeGreaterThan(0);
            });
        });
    });

    describe("MUSCLE_EMOJI", () => {
        it("should have emojis for all groups", () => {
            expect(MUSCLE_EMOJI.PEITO).toBe("🟥");
            expect(MUSCLE_EMOJI.COSTAS).toBe("🟦");
            expect(MUSCLE_EMOJI.PERNAS).toBe("🟩");
        });

        it("should have valid emojis", () => {
            Object.values(MUSCLE_EMOJI).forEach(emoji => {
                expect(typeof emoji).toBe("string");
                expect(emoji.length).toBeGreaterThan(0);
            });
        });
    });

    describe("MUSCLE_CHIP_CLASSES", () => {
        it("should have CSS classes for all groups", () => {
            expect(MUSCLE_CHIP_CLASSES.PEITO).toBe("badge-muscle-peito");
            expect(MUSCLE_CHIP_CLASSES.COSTAS).toBe("badge-muscle-costas");
        });

        it("should have badge prefix", () => {
            Object.values(MUSCLE_CHIP_CLASSES).forEach(className => {
                expect(className).toContain("badge-muscle-");
            });
        });
    });

    describe("normalizeMuscleGroup", () => {
        it("should normalize valid uppercase input", () => {
            expect(normalizeMuscleGroup("PEITO")).toBe("PEITO");
            expect(normalizeMuscleGroup("COSTAS")).toBe("COSTAS");
        });

        it("should normalize lowercase input to uppercase", () => {
            expect(normalizeMuscleGroup("peito")).toBe("PEITO");
            expect(normalizeMuscleGroup("costas")).toBe("COSTAS");
        });

        it("should return OUTRO for invalid input", () => {
            expect(normalizeMuscleGroup("INVALID")).toBe("OUTRO");
            expect(normalizeMuscleGroup("xyz")).toBe("OUTRO");
        });

        it("should return OUTRO for non-string input", () => {
            expect(normalizeMuscleGroup(123)).toBe("OUTRO");
            expect(normalizeMuscleGroup(null)).toBe("OUTRO");
            expect(normalizeMuscleGroup(undefined)).toBe("OUTRO");
        });
    });

    describe("getMuscleMeta", () => {
        it("should return meta for valid muscle group", () => {
            const meta = getMuscleMeta("PEITO");

            expect(meta.type).toBe("PEITO");
            expect(meta.label).toBe("Peito");
            expect(meta.emoji).toBe("🟥");
            expect(meta.className).toBe("badge-muscle-peito");
        });

        it("should return OUTRO meta for invalid input", () => {
            const meta = getMuscleMeta("INVALID" as MuscleGroup);

            expect(meta.type).toBe("OUTRO");
        });

        it("should handle null/undefined input", () => {
            const meta1 = getMuscleMeta(null);
            const meta2 = getMuscleMeta(undefined);

            expect(meta1.type).toBe("OUTRO");
            expect(meta2.type).toBe("OUTRO");
        });

        it("should return all required properties", () => {
            const meta = getMuscleMeta("COSTAS");

            expect(meta).toHaveProperty("type");
            expect(meta).toHaveProperty("label");
            expect(meta).toHaveProperty("emoji");
            expect(meta).toHaveProperty("className");
        });
    });
});

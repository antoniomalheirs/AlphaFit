// tests/unit/trainingTypes.test.ts
import { describe, it, expect } from "vitest";
import {
    TRAINING_TYPES,
    TRAINING_TYPE_LABELS,
    TRAINING_TYPE_EMOJI,
    normalizeTrainingType,
    getTrainingTypeChipMeta,
} from "@/lib/trainingTypes";

describe("trainingTypes", () => {
    describe("TRAINING_TYPES", () => {
        it("should contain all training types", () => {
            expect(TRAINING_TYPES).toContain("COSTAS");
            expect(TRAINING_TYPES).toContain("PEITO");
            expect(TRAINING_TYPES).toContain("PERNAS");
            expect(TRAINING_TYPES).toContain("CARDIO");
        });

        it("should be readonly array", () => {
            expect(Array.isArray(TRAINING_TYPES)).toBe(true);
            expect(TRAINING_TYPES.length).toBeGreaterThan(0);
        });
    });

    describe("TRAINING_TYPE_LABELS", () => {
        it("should have Portuguese labels", () => {
            expect(TRAINING_TYPE_LABELS.COSTAS).toBe("Costas");
            expect(TRAINING_TYPE_LABELS.PEITO).toBe("Peito");
            expect(TRAINING_TYPE_LABELS.PERNAS).toBe("Pernas");
        });
    });

    describe("TRAINING_TYPE_EMOJI", () => {
        it("should have emojis for all types", () => {
            expect(TRAINING_TYPE_EMOJI.COSTAS).toBe("🟦");
            expect(TRAINING_TYPE_EMOJI.PEITO).toBe("🟥");
            expect(TRAINING_TYPE_EMOJI.PERNAS).toBe("🟩");
        });
    });

    describe("normalizeTrainingType", () => {
        it("should normalize valid input", () => {
            expect(normalizeTrainingType("COSTAS")).toBe("COSTAS");
            expect(normalizeTrainingType("costas")).toBe("COSTAS");
        });

        it("should return GERAL for invalid input", () => {
            expect(normalizeTrainingType("INVALID")).toBe("GERAL");
            expect(normalizeTrainingType(123)).toBe("GERAL");
        });
    });

    describe("getTrainingTypeChipMeta", () => {
        it("should return complete meta", () => {
            const meta = getTrainingTypeChipMeta("PEITO");

            expect(meta.type).toBe("PEITO");
            expect(meta.label).toBe("Peito");
            expect(meta.emoji).toBe("🟥");
            expect(meta.className).toBe("badge-muscle-peito");
        })
            ;
    });
});

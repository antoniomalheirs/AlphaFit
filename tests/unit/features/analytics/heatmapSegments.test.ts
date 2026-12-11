
import { describe, it, expect } from "vitest";
import {
    getHeatColor,
    FRONT_SEGMENTS,
    BACK_SEGMENTS,
    FRONT_PATH_SEGMENTS,
    BACK_PATH_SEGMENTS,
} from "@/features/analytics/heatmapSegments";
import { MUSCLE_GROUPS } from "@/lib/muscleTypes";

describe("heatmapSegments", () => {
    describe("getHeatColor", () => {
        it("should return correct colors for various intensities", () => {
            expect(getHeatColor(0)).toBe("#f8fafc");
            expect(getHeatColor(-1)).toBe("#f8fafc");
            expect(getHeatColor(0.1)).toBe("#ffe4e6");
            expect(getHeatColor(0.24)).toBe("#ffe4e6");
            expect(getHeatColor(0.25)).toBe("#fecdd3");
            expect(getHeatColor(0.44)).toBe("#fecdd3");
            expect(getHeatColor(0.45)).toBe("#fb7185");
            expect(getHeatColor(0.69)).toBe("#fb7185");
            expect(getHeatColor(0.70)).toBe("#f43f5e");
            expect(getHeatColor(0.89)).toBe("#f43f5e");
            expect(getHeatColor(0.90)).toBe("#be123c");
            expect(getHeatColor(1.0)).toBe("#be123c");
        });
    });

    describe("Segments Configuration", () => {
        it("should have unique IDs in FRONT_SEGMENTS", () => {
            const ids = FRONT_SEGMENTS.map((s) => s.id);
            const unique = new Set(ids);
            expect(unique.size).toBe(ids.length);
        });

        it("should have unique IDs in BACK_SEGMENTS", () => {
            const ids = BACK_SEGMENTS.map((s) => s.id);
            const unique = new Set(ids);
            expect(unique.size).toBe(ids.length);
        });

        it("should use valid muscle groups in FRONT_SEGMENTS", () => {
            FRONT_SEGMENTS.forEach((s) => {
                s.muscles.forEach((m) => {
                    expect(MUSCLE_GROUPS).toContain(m);
                });
            });
        });

        it("should use valid muscle groups in BACK_SEGMENTS", () => {
            BACK_SEGMENTS.forEach((s) => {
                s.muscles.forEach((m) => {
                    expect(MUSCLE_GROUPS).toContain(m);
                });
            });
        });

        it("should verify path segments exist", () => {
            expect(FRONT_PATH_SEGMENTS.length).toBeGreaterThan(0);
            expect(BACK_PATH_SEGMENTS.length).toBeGreaterThan(0);
        });
    });
});

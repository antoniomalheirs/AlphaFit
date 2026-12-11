
import { describe, it, expect } from "vitest";
import { MUSCLE_DISPLAY } from "@/features/analytics/heatmapUtils";
import { MUSCLE_GROUPS } from "@/lib/muscleTypes";

describe("heatmapUtils", () => {
    it("should export MUSCLE_DISPLAY with correct structure", () => {
        expect(MUSCLE_DISPLAY).toBeDefined();
        expect(Array.isArray(MUSCLE_DISPLAY)).toBe(true);
        expect(MUSCLE_DISPLAY.length).toBe(MUSCLE_GROUPS.length);

        MUSCLE_DISPLAY.forEach((item) => {
            expect(item).toHaveProperty("muscle");
            expect(item).toHaveProperty("label");
            expect(item).toHaveProperty("trainingLabel");
            expect(MUSCLE_GROUPS).toContain(item.muscle);
        });
    });
});

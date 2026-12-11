import { describe, it, expect } from "vitest";
import { formatDate, formatNumber } from "../../src/lib/formatters";

describe("formatters", () => {
    describe("formatDate", () => {
        it("should format a valid date object", () => {
            const date = new Date("2023-12-25T12:00:00Z");
            // Note: Locale output depends on the environment, but test-setup sets TZ to UTC.
            // However, toLocaleDateString uses system locale by default.
            // We expect pt-BR format: DD/MM/YYYY
            expect(formatDate(date)).toMatch(/\d{2}\/\d{2}\/\d{4}/);
        });

        it("should format a valid ISO string", () => {
            expect(formatDate("2023-01-01")).toMatch(/\d{2}\/\d{2}\/\d{4}/);
        });

        it("should return '-' for null or undefined", () => {
            expect(formatDate(null)).toBe("-");
            expect(formatDate(undefined)).toBe("-");
        });

        it("should return '-' for invalid date string", () => {
            expect(formatDate("invalid-date")).toBe("-");
        });
    });

    describe("formatNumber", () => {
        it("should format a valid number with default digits", () => {
            expect(formatNumber(10.555)).toBe("10,6");
        });

        it("should format with specified digits", () => {
            expect(formatNumber(10.567, 2)).toBe("10,57");
        });

        it("should replace dot with comma", () => {
            expect(formatNumber(1.2)).toContain(",");
        });

        it("should return '-' for null/undefined/NaN", () => {
            expect(formatNumber(null)).toBe("-");
            expect(formatNumber(undefined)).toBe("-");
            expect(formatNumber(NaN)).toBe("-");
        });
    });
});

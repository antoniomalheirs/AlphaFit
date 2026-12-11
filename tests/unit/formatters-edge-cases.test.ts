import { describe, it, expect } from "vitest";
import { formatDate, formatNumber } from "@/lib/formatters";

describe("formatters - additional edge cases", () => {
    describe("formatDate", () => {
        it("should handle dates at year boundaries", () => {
            const date = new Date("2024-01-01");
            const formatted = formatDate(date);
            expect(formatted).toBe("01/01/2024");
        });

        it("should handle dates at month boundaries", () => {
            const date = new Date("2024-02-29"); // Leap year
            const formatted = formatDate(date);
            expect(formatted).toBe("29/02/2024");
        });

        it("should handle invalid dates gracefully", () => {
            const date = new Date("invalid");
            const formatted = formatDate(date);
            expect(formatted).toBe("-"); // Returns "-" for invalid dates
        });
    });

    describe("formatNumber", () => {
        it("should handle zero", () => {
            const formatted = formatNumber(0);
            expect(formatted).toBe("0,0"); // Default 1 digit
        });

        it("should handle zero with 2 digits", () => {
            const formatted = formatNumber(0, 2);
            expect(formatted).toBe("0,00");
        });

        it("should handle negative numbers", () => {
            const formatted = formatNumber(-1234.56);
            expect(formatted).toBe("-1234,6"); // Default 1 digit
        });

        it("should handle negative numbers with 2 digits", () => {
            const formatted = formatNumber(-1234.56, 2);
            expect(formatted).toBe("-1234,56");
        });

        it("should handle very large numbers", () => {
            const formatted = formatNumber(999999999.99, 2);
            expect(formatted).toBe("999999999,99");
        });

        it("should handle very small decimals", () => {
            const formatted = formatNumber(0.001, 3);
            expect(formatted).toBe("0,001");
        });

        it("should round correctly", () => {
            const formatted = formatNumber(1.996, 2);
            expect(formatted).toBe("2,00");
        });
    });
});

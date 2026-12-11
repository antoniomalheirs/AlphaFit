import { describe, it, expect } from "vitest";

describe("Data Transformation Utils", () => {
    describe("String manipulation", () => {
        it("should trim whitespace", () => {
            const input = "  test  ";
            const result = input.trim();
            expect(result).toBe("test");
        });

        it("should convert to lowercase", () => {
            const input = "TEST@EXAMPLE.COM";
            const result = input.toLowerCase();
            expect(result).toBe("test@example.com");
        });

        it("should handle empty strings", () => {
            const input = "";
            expect(input.length).toBe(0);
        });
    });

    describe("Array operations", () => {
        it("should filter undefined values", () => {
            const input = [1, undefined, 2, null, 3];
            const result = input.filter(x => x !== undefined && x !== null);
            expect(result).toEqual([1, 2, 3]);
        });

        it("should map values correctly", () => {
            const input = [1, 2, 3];
            const result = input.map(x => x * 2);
            expect(result).toEqual([2, 4, 6]);
        });

        it("should reduce arrays", () => {
            const input = [1, 2, 3, 4, 5];
            const result = input.reduce((sum, x) => sum + x, 0);
            expect(result).toBe(15);
        });
    });

    describe("Object operations", () => {
        it("should merge objects", () => {
            const obj1 = { a: 1, b: 2 };
            const obj2 = { b: 3, c: 4 };
            const result = { ...obj1, ...obj2 };
            expect(result).toEqual({ a: 1, b: 3, c: 4 });
        });

        it("should extract object keys", () => {
            const obj = { name: "John", age: 30, city: "NYC" };
            const keys = Object.keys(obj);
            expect(keys).toEqual(["name", "age", "city"]);
        });

        it("should check object property existence", () => {
            const obj = { name: "John" };
            expect("name" in obj).toBe(true);
            expect("age" in obj).toBe(false);
        });
    });
});

describe("Date and Time Operations", () => {
    it("should create valid dates", () => {
        const date = new Date("2024-01-01");
        expect(date.getFullYear()).toBe(2024);
        expect(date.getMonth()).toBe(0); // January is 0
    });

    it("should handle date comparisons", () => {
        const date1 = new Date("2024-01-01");
        const date2 = new Date("2024-01-02");
        expect(date2.getTime()).toBeGreaterThan(date1.getTime());
    });

    it("should calculate time differences", () => {
        const date1 = new Date("2024-01-01");
        const date2 = new Date("2024-01-02");
        const diffMs = date2.getTime() - date1.getTime();
        const diffDays = diffMs / (1000 * 60 * 60 * 24);
        expect(diffDays).toBe(1);
    });
});

describe("Number Operations", () => {
    it("should parse integers correctly", () => {
        expect(parseInt("42")).toBe(42);
        expect(parseInt("42.7")).toBe(42);
        expect(parseInt("abc")).toBeNaN();
    });

    it("should parse floats correctly", () => {
        expect(parseFloat("42.7")).toBe(42.7);
        expect(parseFloat("42")).toBe(42);
    });

    it("should handle number precision", () => {
        const num = 0.1 + 0.2;
        expect(num).toBeCloseTo(0.3);
    });

    it("should check for NaN", () => {
        expect(Number.isNaN(NaN)).toBe(true);
        expect(Number.isNaN(42)).toBe(false);
        expect(Number.isNaN("abc")).toBe(false);
    });
});

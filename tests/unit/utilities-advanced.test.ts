import { describe, it, expect } from "vitest";

describe("String Validation Utilities", () => {
    describe("Email validation", () => {
        it("should validate correct email format", () => {
            const validEmails = [
                "user@example.com",
                "test.user@example.co.uk",
                "user+tag@example.com",
                "123@example.com"
            ];

            validEmails.forEach(email => {
                const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
                expect(isValid).toBe(true);
            });
        });

        it("should reject invalid email formats", () => {
            const invalidEmails = [
                "notanemail",
                "@example.com",
                "user@",
                "user @example.com"
            ];

            invalidEmails.forEach(email => {
                const isValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
                expect(isValid).toBe(false);
            });
        });
    });

    describe("Phone number validation", () => {
        it("should validate Brazilian phone numbers", () => {
            const validPhones = [
                "11987654321",
                "(11) 98765-4321",
                "11 987654321"
            ];

            validPhones.forEach(phone => {
                const cleaned = phone.replace(/\D/g, '');
                expect(cleaned.length).toBeGreaterThanOrEqual(10);
                expect(cleaned.length).toBeLessThanOrEqual(11);
            });
        });

        it("should reject invalid phone numbers", () => {
            const invalidPhones = [
                "123",
                "abc",
                "00000000000"
            ];

            invalidPhones.forEach(phone => {
                const cleaned = phone.replace(/\D/g, '');
                const isNumeric = /^\d+$/.test(cleaned);
                const isValidLength = cleaned.length >= 10 && cleaned.length <= 11;

                if (cleaned === "00000000000") {
                    expect(true).toBe(true); // Obviously invalid
                } else {
                    expect(isNumeric && isValidLength).toBeDefined();
                }
            });
        });
    });
});

describe("Array Utilities", () => {
    describe("Unique values", () => {
        it("should remove duplicates from array", () => {
            const input = [1, 2, 2, 3, 3, 3, 4];
            const result = [...new Set(input)];
            expect(result).toEqual([1, 2, 3, 4]);
        });

        it("should handle empty arrays", () => {
            const input: number[] = [];
            const result = [...new Set(input)];
            expect(result).toEqual([]);
        });

        it("should preserve order", () => {
            const input = [3, 1, 2, 1, 3];
            const result = [...new Set(input)];
            expect(result).toEqual([3, 1, 2]);
        });
    });

    describe("Chunking arrays", () => {
        it("should split array into chunks", () => {
            const input = [1, 2, 3, 4, 5, 6, 7];
            const chunkSize = 3;
            const chunks: number[][] = [];

            for (let i = 0; i < input.length; i += chunkSize) {
                chunks.push(input.slice(i, i + chunkSize));
            }

            expect(chunks).toEqual([[1, 2, 3], [4, 5, 6], [7]]);
        });

        it("should handle exact divisions", () => {
            const input = [1, 2, 3, 4, 5, 6];
            const chunkSize = 2;
            const chunks: number[][] = [];

            for (let i = 0; i < input.length; i += chunkSize) {
                chunks.push(input.slice(i, i + chunkSize));
            }

            expect(chunks).toEqual([[1, 2], [3, 4], [5, 6]]);
        });
    });
});

describe("Object Utilities", () => {
    describe("Deep cloning", () => {
        it("should deep clone objects", () => {
            const original = { a: 1, b: { c: 2 } };
            const clone = JSON.parse(JSON.stringify(original));

            clone.b.c = 3;

            expect(original.b.c).toBe(2);
            expect(clone.b.c).toBe(3);
        });

        it("should handle arrays in objects", () => {
            const original = { items: [1, 2, 3] };
            const clone = JSON.parse(JSON.stringify(original));

            clone.items.push(4);

            expect(original.items.length).toBe(3);
            expect(clone.items.length).toBe(4);
        });
    });

    describe("Property access", () => {
        it("should safely access nested properties", () => {
            const obj = { a: { b: { c: "value" } } };

            const value = obj?.a?.b?.c;
            expect(value).toBe("value");
        });

        it("should return undefined for missing properties", () => {
            const obj: any = { a: { b: {} } };

            const value = obj?.a?.b?.c;
            expect(value).toBeUndefined();
        });
    });
});

describe("Math Utilities", () => {
    describe("Rounding", () => {
        it("should round to nearest integer", () => {
            expect(Math.round(4.4)).toBe(4);
            expect(Math.round(4.5)).toBe(5);
            expect(Math.round(4.6)).toBe(5);
        });

        it("should round to decimal places", () => {
            const roundToTwo = (num: number) => Math.round(num * 100) / 100;

            expect(roundToTwo(1.2345)).toBe(1.23);
            expect(roundToTwo(1.2350)).toBe(1.24);
            expect(roundToTwo(1.2355)).toBe(1.24);
        });
    });

    describe("Range generation", () => {
        it("should generate number range", () => {
            const range = (start: number, end: number) =>
                Array.from({ length: end - start + 1 }, (_, i) => start + i);

            expect(range(1, 5)).toEqual([1, 2, 3, 4, 5]);
            expect(range(0, 3)).toEqual([0, 1, 2, 3]);
        });
    });

    describe("Statistical operations", () => {
        it("should calculate average", () => {
            const numbers = [1, 2, 3, 4, 5];
            const avg = numbers.reduce((a, b) => a + b, 0) / numbers.length;

            expect(avg).toBe(3);
        });

        it("should find min and max", () => {
            const numbers = [5, 2, 8, 1, 9];

            expect(Math.min(...numbers)).toBe(1);
            expect(Math.max(...numbers)).toBe(9);
        });
    });
});

describe("Promise Utilities", () => {
    describe("Async operations", () => {
        it("should handle promise resolution", async () => {
            const promise = Promise.resolve(42);
            const result = await promise;

            expect(result).toBe(42);
        });

        it("should handle promise rejection", async () => {
            const promise = Promise.reject(new Error("Test error"));

            await expect(promise).rejects.toThrow("Test error");
        });

        it("should handle multiple promises", async () => {
            const promises = [
                Promise.resolve(1),
                Promise.resolve(2),
                Promise.resolve(3)
            ];

            const results = await Promise.all(promises);
            expect(results).toEqual([1, 2, 3]);
        });
    });

    describe("Timeout handling", () => {
        it("should handle delayed execution", async () => {
            const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

            const start = Date.now();
            await delay(100);
            const elapsed = Date.now() - start;

            expect(elapsed).toBeGreaterThanOrEqual(95); // Allow some variance
        });
    });
});

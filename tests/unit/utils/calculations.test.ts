import { describe, it, expect } from "vitest";

/**
 * Business Logic Unit Tests
 * 
 * These calculations were previously tested in E2E tests (workflows/progress-tracking.spec.ts
 * and workflows/task-management.spec.ts) which was inefficient.
 * 
 * Unit tests run in ~1ms vs ~30s for E2E.
 */

describe("Assessment Calculations", () => {
    describe("BMI Calculator", () => {
        const calculateBMI = (weight: number, heightCm: number): number => {
            const heightM = heightCm / 100;
            return parseFloat((weight / (heightM * heightM)).toFixed(1));
        };

        it("should calculate BMI correctly for normal weight", () => {
            expect(calculateBMI(70, 175)).toBeCloseTo(22.9, 1);
        });

        it("should calculate BMI for overweight", () => {
            expect(calculateBMI(80, 175)).toBeCloseTo(26.1, 1);
        });

        it("should calculate BMI after weight loss", () => {
            expect(calculateBMI(75, 175)).toBeCloseTo(24.5, 1);
        });
    });

    describe("Body Fat Validation", () => {
        const isValidBodyFat = (bf: number): boolean => {
            return bf >= 3 && bf <= 60;
        };

        it("should accept valid body fat percentages", () => {
            expect(isValidBodyFat(15)).toBe(true);
            expect(isValidBodyFat(25)).toBe(true);
            expect(isValidBodyFat(3)).toBe(true);
            expect(isValidBodyFat(60)).toBe(true);
        });

        it("should reject body fat below minimum", () => {
            expect(isValidBodyFat(2)).toBe(false);
            expect(isValidBodyFat(0)).toBe(false);
        });

        it("should reject body fat above maximum", () => {
            expect(isValidBodyFat(65)).toBe(false);
            expect(isValidBodyFat(100)).toBe(false);
        });
    });

    describe("Progress Calculator", () => {
        const calculateProgress = (initial: number, current: number): number => {
            return parseFloat((((current - initial) / initial) * 100).toFixed(1));
        };

        it("should calculate weight loss progress", () => {
            expect(calculateProgress(80, 75)).toBeCloseTo(-6.25, 0);
        });

        it("should calculate weight gain progress", () => {
            expect(calculateProgress(70, 75)).toBeCloseTo(7.1, 0);
        });

        it("should return 0 for no change", () => {
            expect(calculateProgress(75, 75)).toBe(0);
        });
    });

    describe("Measurement Range Validation", () => {
        const measurements = {
            weight: { min: 30, max: 300 },
            height: { min: 100, max: 250 },
            bodyFat: { min: 3, max: 60 },
            muscleMass: { min: 20, max: 100 }
        };

        const isValidMeasurement = (value: number, type: keyof typeof measurements): boolean => {
            const range = measurements[type];
            return value >= range.min && value <= range.max;
        };

        it("should validate weight range", () => {
            expect(isValidMeasurement(75, 'weight')).toBe(true);
            expect(isValidMeasurement(25, 'weight')).toBe(false);
            expect(isValidMeasurement(350, 'weight')).toBe(false);
        });

        it("should validate height range", () => {
            expect(isValidMeasurement(175, 'height')).toBe(true);
            expect(isValidMeasurement(90, 'height')).toBe(false);
            expect(isValidMeasurement(300, 'height')).toBe(false);
        });

        it("should validate body fat range", () => {
            expect(isValidMeasurement(15, 'bodyFat')).toBe(true);
            expect(isValidMeasurement(70, 'bodyFat')).toBe(false);
        });
    });
});

describe("Task Statistics Calculations", () => {
    interface TaskStats {
        total: number;
        done: number;
        pending: number;
    }

    const calculateCompletion = (stats: TaskStats): number => {
        if (stats.total === 0) return 0;
        return Math.round((stats.done / stats.total) * 100);
    };

    it("should calculate 70% completion", () => {
        expect(calculateCompletion({ total: 10, done: 7, pending: 3 })).toBe(70);
    });

    it("should calculate 100% completion", () => {
        expect(calculateCompletion({ total: 5, done: 5, pending: 0 })).toBe(100);
    });

    it("should return 0 for empty task list", () => {
        expect(calculateCompletion({ total: 0, done: 0, pending: 0 })).toBe(0);
    });

    describe("Priority Score", () => {
        type Priority = 'low' | 'medium' | 'high';

        const getPriorityScore = (priority: Priority): number => {
            const scores = { low: 1, medium: 2, high: 3 };
            return scores[priority];
        };

        it("should return correct score for each priority", () => {
            expect(getPriorityScore('low')).toBe(1);
            expect(getPriorityScore('medium')).toBe(2);
            expect(getPriorityScore('high')).toBe(3);
        });
    });

    describe("Average Completion Rate", () => {
        interface ClientStats {
            name: string;
            total: number;
            done: number;
        }

        const calculateAverageCompletion = (clients: ClientStats[]): number => {
            if (clients.length === 0) return 0;
            const clientsWithTasks = clients.filter(c => c.total > 0);
            if (clientsWithTasks.length === 0) return 0;

            const sum = clientsWithTasks.reduce((acc, client) => {
                return acc + (client.done / client.total);
            }, 0);

            return Math.round((sum / clientsWithTasks.length) * 100);
        };

        it("should calculate average across multiple clients", () => {
            const testClients: ClientStats[] = [
                { name: 'Client 1', total: 10, done: 8 },   // 80%
                { name: 'Client 2', total: 5, done: 5 },    // 100%
                { name: 'Client 3', total: 8, done: 4 },    // 50%
                { name: 'Client 4', total: 0, done: 0 },    // Should be ignored
            ];

            expect(calculateAverageCompletion(testClients)).toBe(77); // (80 + 100 + 50) / 3
        });

        it("should return 0 for empty client list", () => {
            expect(calculateAverageCompletion([])).toBe(0);
        });
    });
});

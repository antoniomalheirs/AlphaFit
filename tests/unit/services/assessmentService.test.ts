// tests/unit/services/assessmentService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    listClientAssessments,
    createClientAssessment,
    updateClientAssessment,
    deleteClientAssessment,
    type AssessmentData,
} from "@/features/assessments/server/assessmentService";
import { prisma } from "@/lib/prisma";

vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        clientAssessment: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
    },
}));

describe("assessmentService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("listClientAssessments", () => {
        it("should list assessments ordered by date desc", async () => {
            (prisma.clientAssessment.findMany as any).mockResolvedValue([
                { id: 1, assessmentDate: new Date("2024-01-15") },
                { id: 2, assessmentDate: new Date("2024-01-01") },
            ]);

            const result = await listClientAssessments(1);

            expect(result).toHaveLength(2);
            expect(prisma.clientAssessment.findMany).toHaveBeenCalledWith({
                where: { clientId: 1 },
                orderBy: { assessmentDate: "desc" },
            });
        });
    });

    describe("createClientAssessment", () => {
        it("should create assessment with all fields", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({
                id: 1,
                clientId: 1,
                weightKg: 70,
                heightCm: 170,
            });

            const data: AssessmentData = {
                weightKg: 70,
                heightCm: 170,
                bodyFatPct: 15.5,
                chestCm: 95,
                waistCm: 80,
                hipCm: 90,
                thighCm: 55,
                armCm: 35,
                notes: "Test note",
            };

            await createClientAssessment(1, "provider-123", data);

            expect(prisma.clientAssessment.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    clientId: 1,
                    providerId: "provider-123",
                    weightKg: 70,
                    heightCm: 170,
                    bodyFatPct: 15.5,
                    chestCm: 95,
                    waistCm: 80,
                    hipCm: 90,
                    thighCm: 55,
                    armCm: 35,
                    notes: "Test note",
                }),
            });
        });

        it("should auto-calculate BMI when weight and height provided", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({
                id: 1,
                bmi: 24.2,
            });

            const data: AssessmentData = {
                weightKg: 70,
                heightCm: 170, // 1.7m
                // BMI = 70 / (1.7 * 1.7) = 24.22... → 24.2
            };

            await createClientAssessment(1, "provider-123", data);

            expect(prisma.clientAssessment.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    bmi: 24.2,
                }),
            });
        });

        it("should NOT calculate BMI if height is zero", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 1 });

            const data: AssessmentData = {
                weightKg: 70,
                heightCm: 0,
            };

            await createClientAssessment(1, "provider-123", data);

            expect(prisma.clientAssessment.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    bmi: null,
                }),
            });
        });

        it("should use provided BMI instead of calculating", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 1 });

            const data: AssessmentData = {
                weightKg: 70,
                heightCm: 170,
                bmi: 99.9, // Custom value
            };

            await createClientAssessment(1, "provider-123", data);

            expect(prisma.clientAssessment.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    bmi: 99.9, // Should use provided, not calculated
                }),
            });
        });

        it("should handle missing optional fields", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 1 });

            const data: AssessmentData = {
                weightKg: 70,
            };

            await createClientAssessment(1, "provider-123", data);

            expect(prisma.clientAssessment.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    weightKg: 70,
                    heightCm: null,
                    bodyFatPct: null,
                    chestCm: null,
                }),
            });
        });

        it("should set current date if not provided", async () => {
            const now = new Date();
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 1 });

            const data: AssessmentData = {
                weightKg: 70,
            };

            await createClientAssessment(1, "provider-123", data);

            const call = (prisma.clientAssessment.create as any).mock.calls[0][0];
            expect(call.data.assessmentDate).toBeInstanceOf(Date);
            expect(call.data.assessmentDate.getTime()).toBeGreaterThanOrEqual(
                now.getTime() - 1000
            );
        });

        it("should use provided assessment date", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 1 });

            const customDate = new Date("2024-01-15");
            const data: AssessmentData = {
                assessmentDate: customDate,
                weightKg: 70,
            };

            await createClientAssessment(1, "provider-123", data);

            expect(prisma.clientAssessment.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    assessmentDate: customDate,
                }),
            });
        });
    });

    describe("updateClientAssessment", () => {
        it("should throw error if assessment not found", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue(null);

            const data: AssessmentData = { weightKg: 75 };

            await expect(
                updateClientAssessment(1, 99, data)
            ).rejects.toThrow("ASSESSMENT_NOT_FOUND");
        });

        it("should throw error if wrong client", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue({
                id: 1,
                clientId: 999, // Different client
            });

            const data: AssessmentData = { weightKg: 75 };

            await expect(
                updateClientAssessment(1, 1, data)
            ).rejects.toThrow("ASSESSMENT_NOT_FOUND");
        });

        it("should update only provided fields", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue({
                id: 1,
                clientId: 1,
                weightKg: 70,
                heightCm: 170,
            });
            (prisma.clientAssessment.update as any).mockResolvedValue({ id: 1 });

            const data: AssessmentData = {
                bodyFatPct: 18.5,
            };

            await updateClientAssessment(1, 1, data);

            expect(prisma.clientAssessment.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: expect.objectContaining({
                    bodyFatPct: 18.5,
                }),
            });
        });

        it("should recalculate BMI when weight/height changed", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue({
                id: 1,
                clientId: 1,
                weightKg: 70,
                heightCm: 170,
                bmi: 24.2,
            });
            (prisma.clientAssessment.update as any).mockResolvedValue({ id: 1 });

            const data: AssessmentData = {
                weightKg: 75, // Changed weight
            };

            await updateClientAssessment(1, 1, data);

            // New BMI: 75 / (1.7 * 1.7) = 25.95... → 26.0
            expect(prisma.clientAssessment.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: expect.objectContaining({
                    weightKg: 75,
                    bmi: 26.0,
                }),
            });
        });

        it("should NOT recalculate BMI if explicitly provided", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue({
                id: 1,
                clientId: 1,
                weightKg: 70,
                heightCm: 170,
            });
            (prisma.clientAssessment.update as any).mockResolvedValue({ id: 1 });

            const data: AssessmentData = {
                weightKg: 75,
                bmi: 99.9, // Custom BMI
            };

            await updateClientAssessment(1, 1, data);

            expect(prisma.clientAssessment.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: expect.objectContaining({
                    bmi: 99.9, // Should use provided BMI
                }),
            });
        });

        it("should allow setting fields to null", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue({
                id: 1,
                clientId: 1,
                bodyFatPct: 15.5,
            });
            (prisma.clientAssessment.update as any).mockResolvedValue({ id: 1 });

            const data: AssessmentData = {
                bodyFatPct: null,
            };

            await updateClientAssessment(1, 1, data);

            expect(prisma.clientAssessment.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: expect.objectContaining({
                    bodyFatPct: null,
                }),
            });
        });
    });

    describe("deleteClientAssessment", () => {
        it("should throw error if assessment not found", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue(null);

            await expect(
                deleteClientAssessment(1, 99)
            ).rejects.toThrow("ASSESSMENT_NOT_FOUND");
        });

        it("should throw error if wrong client", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue({
                id: 1,
                clientId: 999,
            });

            await expect(
                deleteClientAssessment(1, 1)
            ).rejects.toThrow("ASSESSMENT_NOT_FOUND");
        });

        it("should delete assessment", async () => {
            (prisma.clientAssessment.findUnique as any).mockResolvedValue({
                id: 1,
                clientId: 1,
            });
            (prisma.clientAssessment.delete as any).mockResolvedValue({});

            await deleteClientAssessment(1, 1);

            expect(prisma.clientAssessment.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });
        });
    });

    describe("BMI calculation edge cases", () => {
        it("should calculate BMI correctly for different heights", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 1 });

            // Test case 1: 80kg, 180cm → BMI = 24.7
            await createClientAssessment(1, "p1", {
                weightKg: 80,
                heightCm: 180,
            });

            expect(prisma.clientAssessment.create).toHaveBeenLastCalledWith({
                data: expect.objectContaining({ bmi: 24.7 }),
            });

            vi.clearAllMocks();
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 2 });

            // Test case 2: 60kg, 160cm → BMI = 23.4
            await createClientAssessment(1, "p1", {
                weightKg: 60,
                heightCm: 160,
            });

            expect(prisma.clientAssessment.create).toHaveBeenLastCalledWith({
                data: expect.objectContaining({ bmi: 23.4 }),
            });
        });

        it("should handle very high BMI values", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 1 });

            await createClientAssessment(1, "p1", {
                weightKg: 150,
                heightCm: 160, // BMI = 58.6
            });

            expect(prisma.clientAssessment.create).toHaveBeenCalledWith({
                data: expect.objectContaining({ bmi: 58.6 }),
            });
        });

        it("should handle very low BMI values", async () => {
            (prisma.clientAssessment.create as any).mockResolvedValue({ id: 1 });

            await createClientAssessment(1, "p1", {
                weightKg: 45,
                heightCm: 180, // BMI = 13.9
            });

            expect(prisma.clientAssessment.create).toHaveBeenCalledWith({
                data: expect.objectContaining({ bmi: 13.9 }),
            });
        });
    });
});

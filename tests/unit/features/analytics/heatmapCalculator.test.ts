
import { describe, it, expect, vi, beforeEach } from "vitest";
import { getHeatmapSnapshotForUser } from "@/features/analytics/heatmapCalculator";
import { prisma } from "@/lib/prisma";

// Mock Prisma
vi.mock("@/lib/prisma", () => ({
    prisma: {
        client: {
            findFirst: vi.fn(),
            findUnique: vi.fn(),
        },
        clientTask: {
            findMany: vi.fn(),
        },
    },
}));

describe("heatmapCalculator", () => {
    describe("getHeatmapSnapshotForUser", () => {
        beforeEach(() => {
            vi.clearAllMocks();
        });

        it("should return empty snapshot if client not found (CLIENT role)", async () => {
            (prisma.client.findFirst as any).mockResolvedValue(null);

            const result = await getHeatmapSnapshotForUser({
                userId: "user-123",
                role: "CLIENT",
            });

            expect(result.empty).toBe(true);
            expect(result.scope).toBe("CLIENT");
            expect(result.totals.tasks).toBe(0);
            expect(result.subjectName).toBeNull();
        });

        it("should return correct volumes for a client with tasks", async () => {
            // Mock Client
            (prisma.client.findFirst as any).mockResolvedValue({
                id: "client-1",
                name: "Test Client",
            });

            // Mock Tasks
            const mockTasks = [
                {
                    trainingType: "PEITO",
                    daysOfWeek: ["MONDAY", "WEDNESDAY", "FRIDAY"],
                    dailyDone: { MONDAY: true },
                    exercises: [
                        {
                            sets: 3,
                            setsProgress: { MONDAY: [true, true, true] }, // 3 completed
                            template: {
                                primaryMuscle: "PEITO",
                                secondaryMuscles: "BRACOS,OMBRO",
                            },
                        },
                    ],
                },
            ];

            (prisma.clientTask.findMany as any).mockResolvedValue(mockTasks);

            const result = await getHeatmapSnapshotForUser({
                userId: "user-123",
                role: "CLIENT",
            });

            expect(result.empty).toBe(false);
            expect(result.subjectName).toBe("Test Client");
            expect(result.totals.tasks).toBe(1);

            // Verification logic:
            // PEITO: Primary. 3 planned (if today is Mon/Wed/Fri) or total range?
            // Wait, `computeExerciseSets` calculates "planned" based on "effectiveDays".
            // effectiveDays = 3 (Mon, Wed, Fri).
            // Planned Sets = 3 sets * 3 days = 9.
            // Completed Sets = 3 (Monday progress). 

            // volumes[PEITO].planned = 9 * 1 (weight) = 9
            // volumes[PEITO].completed = 3 * 1 = 3

            // Secondary: BRACOS, OMBRO (weight 0.5)
            // planned = 9 * 0.5 = 4.5
            // completed = 3 * 0.5 = 1.5

            expect(result.volumes.PEITO.planned).toBe(9);
            expect(result.volumes.PEITO.completed).toBe(3);

            expect(result.volumes.BRACOS.planned).toBe(4.5);
            expect(result.volumes.BRACOS.completed).toBe(1.5);
        });

        it("should handle PROVIDER role correctly", async () => {
            const mockTasks = [
                {
                    trainingType: "COSTAS",
                    daysOfWeek: [],
                    dailyDone: {},
                    client: { name: "Client A" },
                    exercises: [],
                },
            ];

            (prisma.clientTask.findMany as any).mockResolvedValue(mockTasks);

            const result = await getHeatmapSnapshotForUser({
                userId: "provider-1",
                role: "PROVIDER",
            });

            expect(result.scope).toBe("PROVIDER");
            expect(result.totals.tasks).toBe(1);
        });
    });
});

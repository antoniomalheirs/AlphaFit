// tests/unit/services/exerciseService.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
    listExerciseTemplatesForUser,
    createExerciseTemplateForOwner,
    updateExerciseTemplateForOwner,
    deleteExerciseTemplateForOwner,
    type CreateExerciseTemplateInput,
    type UpdateExerciseTemplateInput,
} from "@/features/exercises/server/exerciseService";
import { prisma } from "@/lib/prisma";

// Mock Prisma
vi.mock("@/lib/prisma", () => ({
    CACHE_STRATEGIES: { PUBLIC_DATA: { ttl: 60, swr: 30 }, USER_SESSION: { ttl: 15 }, FREQUENT_LIST: { swr: 10 }, NO_CACHE: undefined },
    prisma: {
        exerciseTemplate: {
            findMany: vi.fn(),
            findUnique: vi.fn(),
            create: vi.fn(),
            update: vi.fn(),
            delete: vi.fn(),
        },
    },
}));

// Mock UploadThing API
vi.mock("uploadthing/server", () => ({
    UTApi: vi.fn(function () {
        return {
            deleteFiles: vi.fn().mockResolvedValue({}),
        };
    }),
}));

describe("exerciseService", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("listExerciseTemplatesForUser", () => {
        it("should list user exercises and public ones", async () => {
            (prisma.exerciseTemplate.findMany as any).mockResolvedValue([
                {
                    id: 1,
                    name: "Supino",
                    ownerId: "user-123",
                    secondaryMuscles: "OMBRO,BRACOS",
                },
                {
                    id: 2,
                    name: "Agachamento",
                    isPublic: true,
                    secondaryMuscles: null,
                },
            ]);

            const result = await listExerciseTemplatesForUser({
                userId: "user-123",
                role: "PROVIDER",
            });

            expect(result.items).toHaveLength(2);
            expect(result.items[0].secondaryMuscles).toEqual(["OMBRO", "BRACOS"]);
            expect(result.items[1].secondaryMuscles).toBe(null);
            expect(result.nextCursor).toBe(null);
        });

        it("should query with OR condition for provider", async () => {
            (prisma.exerciseTemplate.findMany as any).mockResolvedValue([]);

            await listExerciseTemplatesForUser({
                userId: "user-123",
                role: "PROVIDER",
            });

            expect(prisma.exerciseTemplate.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: {
                    OR: [{ ownerId: "user-123" }, { isPublic: true }],
                },
                orderBy: [{ name: "asc" }, { id: "asc" }],
                take: 101,
            }));
        });

        it("should query with OR condition for admin", async () => {
            (prisma.exerciseTemplate.findMany as any).mockResolvedValue([]);

            await listExerciseTemplatesForUser({
                userId: "admin-123",
                role: "ADMIN",
            });

            expect(prisma.exerciseTemplate.findMany).toHaveBeenCalledWith(expect.objectContaining({
                where: {
                    OR: [{ ownerId: "admin-123" }, { isPublic: true }],
                },
                orderBy: [{ name: "asc" }, { id: "asc" }],
                take: 101,
            }));
        });
    });

    describe("createExerciseTemplateForOwner", () => {
        it("should create exercise with trimmed fields", async () => {
            (prisma.exerciseTemplate.create as any).mockResolvedValue({ id: 1 });

            const input: CreateExerciseTemplateInput = {
                ownerId: "user-123",
                role: "PROVIDER",
                name: "  Supino  ",
                description: "  Descrição  ",
                videoUrl: "  https://video.url  ",
                imageUrl: "  https://image.url  ",
                tips: "  Dicas  ",
            };

            await createExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    name: "Supino",
                    description: "Descrição",
                    videoUrl: "https://video.url",
                    imageUrl: "https://image.url",
                    tips: "Dicas",
                }),
            });
        });

        it("should normalize primary muscle to uppercase", async () => {
            (prisma.exerciseTemplate.create as any).mockResolvedValue({ id: 1 });

            const input: CreateExerciseTemplateInput = {
                ownerId: "user-123",
                role: "PROVIDER",
                name: "Test",
                primaryMuscle: "peito",
            };

            await createExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    primaryMuscle: "PEITO",
                }),
            });
        });

        it("should default to OUTRO for invalid muscle group", async () => {
            (prisma.exerciseTemplate.create as any).mockResolvedValue({ id: 1 });

            const input: CreateExerciseTemplateInput = {
                ownerId: "user-123",
                role: "PROVIDER",
                name: "Test",
                primaryMuscle: "invalid-muscle",
            };

            await createExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    primaryMuscle: "OUTRO",
                }),
            });
        });

        it("should join secondary muscles array with comma", async () => {
            (prisma.exerciseTemplate.create as any).mockResolvedValue({ id: 1 });

            const input: CreateExerciseTemplateInput = {
                ownerId: "user-123",
                role: "PROVIDER",
                name: "Test",
                secondaryMuscles: ["OMBRO", "BRACOS", "CORE"],
            };

            await createExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    secondaryMuscles: "OMBRO,BRACOS,CORE",
                }),
            });
        });

        it("should set isPublic=true only for ADMIN", async () => {
            (prisma.exerciseTemplate.create as any).mockResolvedValue({ id: 1 });

            const input: CreateExerciseTemplateInput = {
                ownerId: "admin-123",
                role: "ADMIN",
                name: "Public Exercise",
                isPublic: true,
            };

            await createExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    isPublic: true,
                }),
            });
        });

        it("should force isPublic=false for PROVIDER", async () => {
            (prisma.exerciseTemplate.create as any).mockResolvedValue({ id: 1 });

            const input: CreateExerciseTemplateInput = {
                ownerId: "user-123",
                role: "PROVIDER",
                name: "Private Exercise",
                isPublic: true, // Trying to set public
            };

            await createExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.create).toHaveBeenCalledWith({
                data: expect.objectContaining({
                    isPublic: false, // Should be forced to false
                }),
            });
        });
    });

    describe("updateExerciseTemplateForOwner", () => {
        it("should throw error if template not found", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue(null);

            const input: UpdateExerciseTemplateInput = {
                id: 1,
                ownerId: "user-123",
                role: "PROVIDER",
                name: "Updated",
            };

            await expect(
                updateExerciseTemplateForOwner(input)
            ).rejects.toThrow("TEMPLATE_NOT_FOUND");
        });

        it("should throw error if wrong owner", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "different-user",
            });

            const input: UpdateExerciseTemplateInput = {
                id: 1,
                ownerId: "user-123",
                role: "PROVIDER",
                name: "Updated",
            };

            await expect(
                updateExerciseTemplateForOwner(input)
            ).rejects.toThrow("TEMPLATE_NOT_FOUND");
        });

        it("should update only provided fields", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "user-123",
                imageUrl: null,
                videoUrl: null,
            });
            (prisma.exerciseTemplate.update as any).mockResolvedValue({ id: 1 });

            const input: UpdateExerciseTemplateInput = {
                id: 1,
                ownerId: "user-123",
                role: "PROVIDER",
                name: "New Name",
            };

            await updateExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: { name: "New Name" },
            });
        });

        it("should allow ADMIN to update isPublic", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "admin-123",
                imageUrl: null,
                videoUrl: null,
            });
            (prisma.exerciseTemplate.update as any).mockResolvedValue({ id: 1 });

            const input: UpdateExerciseTemplateInput = {
                id: 1,
                ownerId: "admin-123",
                role: "ADMIN",
                isPublic: true,
            };

            await updateExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: { isPublic: true },
            });
        });

        it("should NOT allow PROVIDER to update isPublic", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "user-123",
                imageUrl: null,
                videoUrl: null,
            });
            (prisma.exerciseTemplate.update as any).mockResolvedValue({ id: 1 });

            const input: UpdateExerciseTemplateInput = {
                id: 1,
                ownerId: "user-123",
                role: "PROVIDER",
                name: "Test",
                isPublic: true,
            };

            await updateExerciseTemplateForOwner(input);

            const updateCall = (prisma.exerciseTemplate.update as any).mock.calls[0][0];
            expect(updateCall.data.isPublic).toBeUndefined();
        });

        it("should handle secondary muscles as array", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "user-123",
                imageUrl: null,
                videoUrl: null,
            });
            (prisma.exerciseTemplate.update as any).mockResolvedValue({ id: 1 });

            const input: UpdateExerciseTemplateInput = {
                id: 1,
                ownerId: "user-123",
                role: "PROVIDER",
                secondaryMuscles: ["OMBRO", "CORE"],
            };

            await updateExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: { secondaryMuscles: "OMBRO,CORE" },
            });
        });

        it("should set secondaryMuscles to null if empty array", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "user-123",
                imageUrl: null,
                videoUrl: null,
            });
            (prisma.exerciseTemplate.update as any).mockResolvedValue({ id: 1 });

            const input: UpdateExerciseTemplateInput = {
                id: 1,
                ownerId: "user-123",
                role: "PROVIDER",
                secondaryMuscles: [],
            };

            await updateExerciseTemplateForOwner(input);

            expect(prisma.exerciseTemplate.update).toHaveBeenCalledWith({
                where: { id: 1 },
                data: { secondaryMuscles: null },
            });
        });
    });

    describe("deleteExerciseTemplateForOwner", () => {
        it("should throw error if template not found", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue(null);

            await expect(
                deleteExerciseTemplateForOwner({ id: 1, ownerId: "user-123" })
            ).rejects.toThrow("TEMPLATE_NOT_FOUND");
        });

        it("should throw error if wrong owner", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "different-user",
            });

            await expect(
                deleteExerciseTemplateForOwner({ id: 1, ownerId: "user-123" })
            ).rejects.toThrow("TEMPLATE_NOT_FOUND");
        });

        it("should delete template", async () => {
            (prisma.exerciseTemplate.findUnique as any).mockResolvedValue({
                id: 1,
                ownerId: "user-123",
                imageUrl: null,
                videoUrl: null,
            });
            (prisma.exerciseTemplate.delete as any).mockResolvedValue({});

            await deleteExerciseTemplateForOwner({ id: 1, ownerId: "user-123" });

            expect(prisma.exerciseTemplate.delete).toHaveBeenCalledWith({
                where: { id: 1 },
            });
        });
    });

    describe("muscle group normalization", () => {
        it("should accept all valid muscle groups", async () => {
            (prisma.exerciseTemplate.create as any).mockResolvedValue({ id: 1 });

            const muscles = [
                "PEITO", "COSTAS", "PERNAS", "OMBRO", "BRACOS",
                "CORE", "GLUTEOS", "CARDIO", "OUTRO"
            ];

            for (const muscle of muscles) {
                vi.clearAllMocks();
                const input: CreateExerciseTemplateInput = {
                    ownerId: "user-123",
                    role: "PROVIDER",
                    name: "Test",
                    primaryMuscle: muscle.toLowerCase(), // Test lowercase
                };

                await createExerciseTemplateForOwner(input);

                expect(prisma.exerciseTemplate.create).toHaveBeenCalledWith({
                    data: expect.objectContaining({
                        primaryMuscle: muscle,
                    }),
                });
            }
        });
    });
});

// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the dependencies BEFORE importing the hook
vi.mock("@/hooks/useOfflineAwareData", () => ({
    useOfflineAwareData: vi.fn(() => ({
        data: [],
        loading: false,
        error: null,
        isOffline: false,
        isStale: false,
        refresh: vi.fn(),
    })),
}));

vi.mock("@/features/exercises/api", () => ({
    listExercises: vi.fn(),
}));

vi.mock("@/lib/offlineStore", () => ({
    getOfflineExercises: vi.fn(),
}));

import { renderHook } from "@testing-library/react";
import { useExercises } from "@/features/exercises/useExercises";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";

describe("useExercises", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should use correct key for useOfflineAwareData", () => {
        renderHook(() => useExercises({ q: "push" }));

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["exercise-templates", "push"],
            })
        );
    });

    it("should return empty exercises array by default", () => {
        const { result } = renderHook(() => useExercises());

        expect(result.current.exercises).toEqual([]);
        expect(result.current.loading).toBe(false);
    });

    it("should return exercises when data is available", () => {
        const mockExercises = [
            { id: 1, name: "Push-ups", primaryMuscle: "CHEST" },
            { id: 2, name: "Squats", primaryMuscle: "QUADS" },
        ];

        (useOfflineAwareData as any).mockReturnValue({
            data: mockExercises,
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useExercises());

        expect(result.current.exercises).toEqual(mockExercises);
    });

    it("should indicate loading state", () => {
        (useOfflineAwareData as any).mockReturnValue({
            data: [],
            loading: true,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useExercises());

        expect(result.current.loading).toBe(true);
    });

    it("should indicate offline state", () => {
        (useOfflineAwareData as any).mockReturnValue({
            data: [],
            loading: false,
            error: null,
            isOffline: true,
            isStale: true,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useExercises());

        expect(result.current.isOffline).toBe(true);
        expect(result.current.isStale).toBe(true);
    });
});

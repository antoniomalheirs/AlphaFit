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

vi.mock("@/features/tasks/exercisesApi", () => ({
    listTaskExercises: vi.fn(),
}));

vi.mock("@/lib/offlineStore", () => ({
    getOfflineTaskExercises: vi.fn(),
}));

import { renderHook } from "@testing-library/react";
import { useTaskExercises } from "@/features/tasks/useTaskExercises";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";

describe("useTaskExercises", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should use disabled key when taskId is null", () => {
        renderHook(() => useTaskExercises(null));

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["task-exercises-disabled"],
            })
        );
    });

    it("should use valid key when taskId is provided", () => {
        renderHook(() => useTaskExercises(99));

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["task-exercises", 99],
            })
        );
    });

    it("should return empty array as default for exercises", () => {
        (useOfflineAwareData as any).mockReturnValue({
            data: [],
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useTaskExercises(1));

        expect(result.current.exercises).toEqual([]);
        expect(result.current.loading).toBe(false);
        expect(result.current.isOffline).toBe(false);
    });

    it("should return exercises when data is available", () => {
        const mockExercises = [
            { id: 1, clientTaskId: 1, customName: "Push-ups" },
            { id: 2, clientTaskId: 1, customName: "Squats" },
        ];

        (useOfflineAwareData as any).mockReturnValue({
            data: mockExercises,
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useTaskExercises(1));

        expect(result.current.exercises).toEqual(mockExercises);
        expect(result.current.exercises).toHaveLength(2);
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

        const { result } = renderHook(() => useTaskExercises(1));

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

        const { result } = renderHook(() => useTaskExercises(1));

        expect(result.current.isOffline).toBe(true);
        expect(result.current.isStale).toBe(true);
    });
});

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

vi.mock("@/features/tasks/api", () => ({
    listClientTasks: vi.fn(),
}));

vi.mock("@/lib/offlineStore", () => ({
    getOfflineTasks: vi.fn(),
}));

import { renderHook } from "@testing-library/react";
import { useClientTasks } from "@/features/tasks/useClientTasks";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";

describe("useClientTasks", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should use disabled key when clientId is null", () => {
        renderHook(() => useClientTasks(null));

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["client-tasks-disabled"],
            })
        );
    });

    it("should use valid key when clientId is provided", () => {
        renderHook(() => useClientTasks(42));

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["client-tasks", 42],
            })
        );
    });

    it("should return empty tasks array by default", () => {
        const { result } = renderHook(() => useClientTasks(1));

        expect(result.current.tasks).toEqual([]);
        expect(result.current.loading).toBe(false);
    });

    it("should return tasks when data is available", () => {
        const mockTasks = [
            { id: 1, title: "Task A", done: false },
            { id: 2, title: "Task B", done: true },
        ];

        (useOfflineAwareData as any).mockReturnValue({
            data: mockTasks,
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useClientTasks(1));

        expect(result.current.tasks).toEqual(mockTasks);
        expect(result.current.tasks).toHaveLength(2);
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

        const { result } = renderHook(() => useClientTasks(1));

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

        const { result } = renderHook(() => useClientTasks(1));

        expect(result.current.isOffline).toBe(true);
        expect(result.current.isStale).toBe(true);
    });
});

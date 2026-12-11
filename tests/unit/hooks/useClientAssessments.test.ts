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

vi.mock("@/features/assessments/api", () => ({
    listClientAssessments: vi.fn(),
}));

vi.mock("@/lib/offlineStore", () => ({
    getOfflineAssessments: vi.fn(),
}));

import { renderHook } from "@testing-library/react";
import { useClientAssessments } from "@/features/assessments/useClientAssessments";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";

describe("useClientAssessments", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should use disabled key when clientId is null", () => {
        renderHook(() => useClientAssessments(null));

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["assessments-disabled"],
            })
        );
    });

    it("should use valid key when clientId is provided", () => {
        renderHook(() => useClientAssessments(42));

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["/api/clients/42/assessments"],
            })
        );
    });

    it("should return empty assessments array by default", () => {
        const { result } = renderHook(() => useClientAssessments(1));

        expect(result.current.assessments).toEqual([]);
        expect(result.current.isLoading).toBe(false);
    });

    it("should return assessments when data is available", () => {
        const mockAssessments = [
            { id: 1, clientId: 1, weightKg: 75, createdAt: new Date().toISOString() },
            { id: 2, clientId: 1, weightKg: 74, createdAt: new Date().toISOString() },
        ];

        (useOfflineAwareData as any).mockReturnValue({
            data: mockAssessments,
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useClientAssessments(1));

        expect(result.current.assessments).toEqual(mockAssessments);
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

        const { result } = renderHook(() => useClientAssessments(1));

        expect(result.current.isLoading).toBe(true);
    });
});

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

vi.mock("@/features/feedback/api", () => ({
    listFeedbackThreads: vi.fn(),
}));

vi.mock("@/lib/offlineStore", () => ({
    getOfflineFeedbackThreads: vi.fn(),
}));

import { renderHook } from "@testing-library/react";
import { useFeedbackThreads } from "@/features/feedback/useFeedbackThreads";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";

describe("useFeedbackThreads", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should use correct key for useOfflineAwareData", () => {
        renderHook(() => useFeedbackThreads());

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["feedback-threads"],
            })
        );
    });

    it("should return empty threads array by default", () => {
        const { result } = renderHook(() => useFeedbackThreads());

        expect(result.current.threads).toEqual([]);
        expect(result.current.loading).toBe(false);
    });

    it("should return threads when data is available", () => {
        const mockThreads = [
            { id: 1, trainerId: "t1", clientId: 1, messages: [] },
            { id: 2, trainerId: "t2", clientId: 2, messages: [] },
        ];

        (useOfflineAwareData as any).mockReturnValue({
            data: mockThreads,
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useFeedbackThreads());

        expect(result.current.threads).toEqual(mockThreads);
        expect(result.current.threads).toHaveLength(2);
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

        const { result } = renderHook(() => useFeedbackThreads());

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

        const { result } = renderHook(() => useFeedbackThreads());

        expect(result.current.isOffline).toBe(true);
        expect(result.current.isStale).toBe(true);
    });

    it("should configure polling with swrOptions", () => {
        renderHook(() => useFeedbackThreads());

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                swrOptions: expect.objectContaining({
                    refreshInterval: 15000,
                }),
            })
        );
    });
});

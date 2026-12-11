// @vitest-environment jsdom
import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import useSWR from "swr";
import { useFeedbackThread } from "@/features/feedback/useFeedbackThread";

vi.mock("swr", () => ({ default: vi.fn() }));
vi.mock("@/features/feedback/api", () => ({ getThreadById: vi.fn() }));

describe("useFeedbackThread", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (useSWR as any).mockReturnValue({ data: null, mutate: vi.fn() });
    });

    it("should not fetch if threadId is null", () => {
        renderHook(() => useFeedbackThread(null));
        expect(useSWR).toHaveBeenCalledWith(null, expect.any(Function), expect.any(Object));
    });

    it("should fetch if threadId is valid", () => {
        renderHook(() => useFeedbackThread(55));
        expect(useSWR).toHaveBeenCalledWith(
            ["feedback-thread", 55],
            expect.any(Function),
            expect.objectContaining({
                revalidateOnFocus: true,
                dedupingInterval: 1500,
                keepPreviousData: true,
            })
        );
    });

    it("should return null as default for thread", () => {
        (useSWR as any).mockReturnValue({ data: undefined, mutate: vi.fn() });
        const { result } = renderHook(() => useFeedbackThread(1));
        expect(result.current.thread).toBeNull();
    });
});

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

vi.mock("@/features/clients/api", () => ({
    listClients: vi.fn(),
}));

vi.mock("@/lib/offlineStore", () => ({
    getOfflineClients: vi.fn(),
}));

import { renderHook } from "@testing-library/react";
import { useClients } from "@/features/clients/useClients";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";

describe("useClients", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should pass correct key to useOfflineAwareData", () => {
        renderHook(() => useClients({ q: "search", limit: 10 }));

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["clients", "search", 10, 0, false, false, "full"],
            })
        );
    });

    it("should use default params when none provided", () => {
        renderHook(() => useClients());

        expect(useOfflineAwareData).toHaveBeenCalledWith(
            expect.objectContaining({
                key: ["clients", "", null, 0, false, false, "full"],
            })
        );
    });

    it("should return empty clients array by default", () => {
        const { result } = renderHook(() => useClients());

        expect(result.current.clients).toEqual([]);
        expect(result.current.loading).toBe(false);
    });

    it("should return clients when data is available", () => {
        const mockClients = [
            { id: 1, name: "Client A", email: "a@test.com" },
            { id: 2, name: "Client B", email: "b@test.com" },
        ];

        (useOfflineAwareData as any).mockReturnValue({
            data: mockClients,
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useClients());

        expect(result.current.clients).toEqual(mockClients);
    });

    it("should filter clients by search query", () => {
        const mockClients = [
            { id: 1, name: "John Doe", email: "john@test.com", phone: null },
            { id: 2, name: "Jane Smith", email: "jane@test.com", phone: null },
        ];

        (useOfflineAwareData as any).mockReturnValue({
            data: mockClients,
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useClients({ q: "john" }));

        expect(result.current.clients).toHaveLength(1);
        expect(result.current.clients[0].name).toBe("John Doe");
    });

    it("should limit clients when limit param is provided", () => {
        const mockClients = [
            { id: 1, name: "A", email: "a@test.com" },
            { id: 2, name: "B", email: "b@test.com" },
            { id: 3, name: "C", email: "c@test.com" },
        ];

        (useOfflineAwareData as any).mockReturnValue({
            data: mockClients,
            loading: false,
            error: null,
            isOffline: false,
            isStale: false,
            refresh: vi.fn(),
        });

        const { result } = renderHook(() => useClients({ limit: 2 }));

        expect(result.current.clients).toHaveLength(2);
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

        const { result } = renderHook(() => useClients());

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

        const { result } = renderHook(() => useClients());

        expect(result.current.isOffline).toBe(true);
        expect(result.current.isStale).toBe(true);
    });
});

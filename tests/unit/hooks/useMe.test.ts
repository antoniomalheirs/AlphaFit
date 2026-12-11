// @vitest-environment jsdom
// Tests for the useMe hook which uses MeProvider context

import React, { type ReactNode } from "react";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { SWRConfig } from "swr";

// Mock the API before importing components
vi.mock("@/features/auth/api", () => ({
    getMe: vi.fn(),
}));

// Mock apiClient to prevent actual network calls
vi.mock("@/lib/apiClient", () => ({
    ApiError: class ApiError extends Error {
        status: number;
        constructor(message: string, status: number) {
            super(message);
            this.status = status;
        }
    },
    default: {
        get: vi.fn(),
        post: vi.fn(),
        put: vi.fn(),
        delete: vi.fn(),
    },
}));

import { MeProvider, useMe } from "@/components/MeProvider";
import * as api from "@/features/auth/api";

// Wrapper for testing with MeProvider
function createWrapper() {
    return function TestWrapper({ children }: { children: ReactNode }) {
        return React.createElement(
            SWRConfig,
            { value: { dedupingInterval: 0, provider: () => new Map() } },
            React.createElement(MeProvider, null, children)
        );
    };
}

describe("useMe", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should throw error when used outside MeProvider", () => {
        // Temporarily suppress console.error for this test
        const originalError = console.error;
        console.error = vi.fn();

        expect(() => {
            renderHook(() => useMe());
        }).toThrow("useMe must be used within a MeProvider");

        console.error = originalError;
    });

    it("should return loading state initially", async () => {
        (api.getMe as any).mockImplementation(() => new Promise(() => { })); // Never resolves

        const { result } = renderHook(() => useMe(), { wrapper: createWrapper() });

        expect(result.current.loading).toBe(true);
        expect(result.current.me).toBeNull();
    });

    it("should return user data on successful fetch", async () => {
        const mockUser = {
            id: "user-123",
            email: "test@example.com",
            name: "Test User",
            role: "PROVIDER",
            isPro: true,
        };

        (api.getMe as any).mockResolvedValue(mockUser);

        const { result } = renderHook(() => useMe(), { wrapper: createWrapper() });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.me).toEqual(mockUser);
        expect(result.current.error).toBeUndefined();
    });

    it("should return null for 401 unauthorized (not logged in)", async () => {
        const error401 = { status: 401 };
        (api.getMe as any).mockRejectedValue(error401);

        const { result } = renderHook(() => useMe(), { wrapper: createWrapper() });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.me).toBeNull();
        // 401 errors should be suppressed (user just not logged in)
        expect(result.current.error).toBeUndefined();
    });

    it("should set error for non-401 errors", async () => {
        const error500 = { status: 500, message: "Server error" };
        (api.getMe as any).mockRejectedValue(error500);

        const { result } = renderHook(() => useMe(), { wrapper: createWrapper() });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(result.current.error).toBeDefined();
    });

    it("should provide refresh function", async () => {
        const mockUser = { id: "1", email: "test@example.com" };
        (api.getMe as any).mockResolvedValue(mockUser);

        const { result } = renderHook(() => useMe(), { wrapper: createWrapper() });

        await waitFor(() => {
            expect(result.current.loading).toBe(false);
        });

        expect(typeof result.current.refresh).toBe("function");
    });
});

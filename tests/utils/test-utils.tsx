// tests/utils/test-utils.tsx
// Reusable test utilities with providers for testing hooks

import React, { type ReactNode } from "react";
import { SWRConfig } from "swr";

// Mock Me data for testing
export const mockMe = {
    id: "test-user-123",
    name: "Test User",
    email: "test@example.com",
    role: "PROVIDER" as const,
    image: null,
    isPro: true,
    stripeCustomerId: null,
    lastLoginAt: new Date().toISOString(),
};

export const mockMeClient = {
    ...mockMe,
    id: "test-client-456",
    role: "CLIENT" as const,
};

// Mock MeContext value
export const mockMeContextValue = {
    me: mockMe,
    loading: false,
    error: null,
    refresh: () => Promise.resolve(mockMe),
};

// Wrapper with SWRConfig for testing hooks that use SWR directly
export function TestSWRWrapper({ children }: { children: ReactNode }) {
    return (
        <SWRConfig
            value={{
                dedupingInterval: 0,
                provider: () => new Map(),
            }}
        >
            {children}
        </SWRConfig>
    );
}

// Create a wrapper component for renderHook
export function createTestWrapper() {
    return function TestWrapper({ children }: { children: ReactNode }) {
        return <TestSWRWrapper>{children}</TestSWRWrapper>;
    };
}

// Re-export testing library for convenience
export { renderHook, act, waitFor } from "@testing-library/react";

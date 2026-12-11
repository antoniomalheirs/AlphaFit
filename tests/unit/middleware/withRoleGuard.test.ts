// tests/unit/middleware/withRoleGuard.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock next-auth getServerSession
vi.mock("next-auth", () => ({
    getServerSession: vi.fn(),
}));

// Mock auth options
vi.mock("@/lib/auth", () => ({
    authOptions: { secret: "test" },
}));

// Mock next/navigation
const mockRedirect = vi.fn();
vi.mock("next/navigation", () => ({
    redirect: (url: string) => {
        mockRedirect(url);
        throw new Error(`REDIRECT:${url}`);
    },
}));

import { getServerSession } from "next-auth";
import { requireClientRole, getSessionUserId } from "@/middleware/withRoleGuard";

describe("withRoleGuard", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe("requireClientRole", () => {
        it("should redirect to /login when no session", async () => {
            (getServerSession as any).mockResolvedValue(null);

            await expect(requireClientRole()).rejects.toThrow("REDIRECT:/login");
            expect(mockRedirect).toHaveBeenCalledWith("/login");
        });

        it("should redirect to /login when session has no user", async () => {
            (getServerSession as any).mockResolvedValue({});

            await expect(requireClientRole()).rejects.toThrow("REDIRECT:/login");
            expect(mockRedirect).toHaveBeenCalledWith("/login");
        });

        it("should redirect to / when user role is not CLIENT", async () => {
            (getServerSession as any).mockResolvedValue({
                user: { id: "user-1", role: "PROVIDER" },
            });

            await expect(requireClientRole()).rejects.toThrow("REDIRECT:/");
            expect(mockRedirect).toHaveBeenCalledWith("/");
        });

        it("should redirect to / when user role is ADMIN", async () => {
            (getServerSession as any).mockResolvedValue({
                user: { id: "user-1", role: "ADMIN" },
            });

            await expect(requireClientRole()).rejects.toThrow("REDIRECT:/");
            expect(mockRedirect).toHaveBeenCalledWith("/");
        });

        it("should not redirect when user role is CLIENT", async () => {
            (getServerSession as any).mockResolvedValue({
                user: { id: "user-1", role: "CLIENT" },
            });

            // Should not throw
            await expect(requireClientRole()).resolves.toBeUndefined();
            expect(mockRedirect).not.toHaveBeenCalled();
        });

        it("should not redirect when role is CLIENT even with undefined id", async () => {
            (getServerSession as any).mockResolvedValue({
                user: { role: "CLIENT" },
            });

            await expect(requireClientRole()).resolves.toBeUndefined();
            expect(mockRedirect).not.toHaveBeenCalled();
        });
    });

    describe("getSessionUserId", () => {
        it("should return user id when session exists", async () => {
            (getServerSession as any).mockResolvedValue({
                user: { id: "user-123", role: "CLIENT" },
            });

            const userId = await getSessionUserId();
            expect(userId).toBe("user-123");
        });

        it("should return undefined when no session", async () => {
            (getServerSession as any).mockResolvedValue(null);

            const userId = await getSessionUserId();
            expect(userId).toBeUndefined();
        });

        it("should return undefined when session has no user", async () => {
            (getServerSession as any).mockResolvedValue({});

            const userId = await getSessionUserId();
            expect(userId).toBeUndefined();
        });

        it("should return undefined when user has no id", async () => {
            (getServerSession as any).mockResolvedValue({
                user: { email: "test@example.com" },
            });

            const userId = await getSessionUserId();
            expect(userId).toBeUndefined();
        });
    });
});

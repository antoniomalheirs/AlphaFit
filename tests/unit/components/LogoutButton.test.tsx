/**
 * @vitest-environment jsdom
 */
// tests/unit/components/LogoutButton.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LogoutButton from "@/components/LogoutButton";

// Mock signOut from next-auth
const mockSignOut = vi.fn();
vi.mock("next-auth/react", () => ({
    signOut: (...args: any[]) => mockSignOut(...args),
}));

// Mock utils
vi.mock("@/lib/utils", () => ({
    cn: (...args: string[]) => args.filter(Boolean).join(" "),
}));

describe("LogoutButton", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("should render with correct text", () => {
        render(<LogoutButton />);

        expect(screen.getByRole("button", { name: /Sair/i })).toBeInTheDocument();
    });

    it("should have aria-label for accessibility", () => {
        render(<LogoutButton />);

        const button = screen.getByRole("button", { name: /Sair/i });
        expect(button).toHaveAttribute("aria-label", "Sair");
    });

    it("should call signOut with callbackUrl when clicked", async () => {
        const user = userEvent.setup();
        render(<LogoutButton />);

        const button = screen.getByRole("button", { name: /Sair/i });
        await user.click(button);

        expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/login" });
    });

    it("should accept and apply custom className", () => {
        render(<LogoutButton className="custom-class" />);

        const button = screen.getByRole("button", { name: /Sair/i });
        expect(button.className).toContain("custom-class");
    });
});

/**
 * @vitest-environment jsdom
 */
// tests/unit/components/EmailVerificationBanner.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EmailVerificationBanner from "@/components/EmailVerificationBanner";

// Mock usePathname
const mockPathname = vi.fn();
vi.mock("next/navigation", () => ({
    usePathname: () => mockPathname(),
}));

// Mock useMe hook
const mockMe = {
    email: "test@example.com",
    emailVerified: false,
};

vi.mock("@/features/auth/useMe", () => ({
    useMe: vi.fn(() => ({
        me: mockMe,
        loading: false,
    })),
}));

// Mock sendEmailVerification
const mockSendEmailVerification = vi.fn();
vi.mock("@/features/auth/api", () => ({
    sendEmailVerification: (...args: any[]) => mockSendEmailVerification(...args),
}));

import { useMe } from "@/features/auth/useMe";

describe("EmailVerificationBanner", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockSendEmailVerification.mockResolvedValue({});
        mockPathname.mockReturnValue("/dashboard");
        (useMe as any).mockReturnValue({
            me: { email: "test@example.com", emailVerified: false },
            loading: false,
        });
    });

    describe("Visibility", () => {
        it("should render banner when email is not verified", () => {
            render(<EmailVerificationBanner />);

            expect(screen.getByText(/Confirme seu e-mail/i)).toBeInTheDocument();
        });

        it("should not render on login page", () => {
            mockPathname.mockReturnValue("/login");

            render(<EmailVerificationBanner />);

            expect(screen.queryByText(/Confirme seu e-mail/i)).not.toBeInTheDocument();
        });

        it("should not render on register page", () => {
            mockPathname.mockReturnValue("/register");

            render(<EmailVerificationBanner />);

            expect(screen.queryByText(/Confirme seu e-mail/i)).not.toBeInTheDocument();
        });

        it("should not render on home page", () => {
            mockPathname.mockReturnValue("/");

            render(<EmailVerificationBanner />);

            expect(screen.queryByText(/Confirme seu e-mail/i)).not.toBeInTheDocument();
        });

        it("should not render on forgot-password page", () => {
            mockPathname.mockReturnValue("/forgot-password");

            render(<EmailVerificationBanner />);

            expect(screen.queryByText(/Confirme seu e-mail/i)).not.toBeInTheDocument();
        });

        it("should not render when loading", () => {
            (useMe as any).mockReturnValue({
                me: null,
                loading: true,
            });

            render(<EmailVerificationBanner />);

            expect(screen.queryByText(/Confirme seu e-mail/i)).not.toBeInTheDocument();
        });

        it("should not render when email is verified", () => {
            (useMe as any).mockReturnValue({
                me: { email: "test@example.com", emailVerified: true },
                loading: false,
            });

            render(<EmailVerificationBanner />);

            expect(screen.queryByText(/Confirme seu e-mail/i)).not.toBeInTheDocument();
        });

        it("should not render when no email", () => {
            (useMe as any).mockReturnValue({
                me: { email: null, emailVerified: false },
                loading: false,
            });

            render(<EmailVerificationBanner />);

            expect(screen.queryByText(/Confirme seu e-mail/i)).not.toBeInTheDocument();
        });
    });

    describe("Actions", () => {
        it("should call sendEmailVerification when Reenviar link is clicked", async () => {
            const user = userEvent.setup();
            render(<EmailVerificationBanner />);

            const resendButton = screen.getByRole("button", { name: /Reenviar/i });
            await user.click(resendButton);

            await waitFor(() => {
                expect(mockSendEmailVerification).toHaveBeenCalled();
            });
        });

        it("should show success message after sending", async () => {
            const user = userEvent.setup();
            render(<EmailVerificationBanner />);

            const resendButton = screen.getByRole("button", { name: /Reenviar/i });
            await user.click(resendButton);

            await waitFor(() => {
                expect(screen.getByText(/Enviamos um novo link de verificação para o seu e-mail/i)).toBeInTheDocument();
            });
        });

        it("should show error message when sending fails", async () => {
            mockSendEmailVerification.mockRejectedValue(new Error("Failed"));
            const user = userEvent.setup();
            render(<EmailVerificationBanner />);

            const resendButton = screen.getByRole("button", { name: /Reenviar/i });
            await user.click(resendButton);

            await waitFor(() => {
                expect(screen.getByText(/Não foi possível enviar o e-mail de verificação/i)).toBeInTheDocument();
            });
        });

        it("should hide banner when Fechar is clicked", async () => {
            const user = userEvent.setup();
            render(<EmailVerificationBanner />);

            const closeButton = screen.getByRole("button", { name: /Fechar/i });
            await user.click(closeButton);

            expect(screen.queryByText(/Confirme seu e-mail/i)).not.toBeInTheDocument();
        });

        it("should have a link to profile options", () => {
            render(<EmailVerificationBanner />);

            const optionsLink = screen.getByRole("link", { name: /Opções/i });
            expect(optionsLink).toHaveAttribute("href", "/profile");
        });
    });
});

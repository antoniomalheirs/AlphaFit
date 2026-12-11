/**
 * @vitest-environment jsdom
 */
// tests/unit/components/ForgotPasswordClient.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ForgotPasswordClient from "@/components/ForgotPasswordClient";

// Mock requestPasswordReset
const mockRequestPasswordReset = vi.fn();
vi.mock("@/features/auth/api", () => ({
    requestPasswordReset: (...args: any[]) => mockRequestPasswordReset(...args),
}));

// Mock Button component
vi.mock("@/components/ui/button", () => ({
    Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

describe("ForgotPasswordClient", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockRequestPasswordReset.mockResolvedValue({});
    });

    describe("Rendering", () => {
        it("should render email input field", () => {
            render(<ForgotPasswordClient />);

            expect(screen.getByPlaceholderText(/seuemail@exemplo.com/i)).toBeInTheDocument();
        });

        it("should render submit button", () => {
            render(<ForgotPasswordClient />);

            expect(screen.getByRole("button", { name: /Enviar link de recuperação/i })).toBeInTheDocument();
        });

        it("should render link back to login", () => {
            render(<ForgotPasswordClient />);

            const loginLink = screen.getByRole("link", { name: /Voltar para o login/i });
            expect(loginLink).toHaveAttribute("href", "/login");
        });
    });

    describe("Form Validation", () => {
        it("should show error when email is empty", async () => {
            const user = userEvent.setup();
            render(<ForgotPasswordClient />);

            const submitButton = screen.getByRole("button", { name: /Enviar link de recuperação/i });
            await user.click(submitButton);

            expect(screen.getByText(/Informe um e-mail válido/i)).toBeInTheDocument();
        });

        it("should show error when email is only whitespace", async () => {
            const user = userEvent.setup();
            render(<ForgotPasswordClient />);

            const input = screen.getByPlaceholderText(/seuemail@exemplo.com/i);
            await user.type(input, "   ");

            const submitButton = screen.getByRole("button", { name: /Enviar link de recuperação/i });
            await user.click(submitButton);

            expect(screen.getByText(/Informe um e-mail válido/i)).toBeInTheDocument();
        });
    });

    describe("Form Submission", () => {
        it("should call requestPasswordReset with email", async () => {
            const user = userEvent.setup();
            render(<ForgotPasswordClient />);

            const input = screen.getByPlaceholderText(/seuemail@exemplo.com/i);
            await user.type(input, "test@example.com");

            const submitButton = screen.getByRole("button", { name: /Enviar link de recuperação/i });
            await user.click(submitButton);

            await waitFor(() => {
                expect(mockRequestPasswordReset).toHaveBeenCalledWith("test@example.com");
            });
        });

        it("should show success message after sending", async () => {
            const user = userEvent.setup();
            render(<ForgotPasswordClient />);

            const input = screen.getByPlaceholderText(/seuemail@exemplo.com/i);
            await user.type(input, "test@example.com");

            const submitButton = screen.getByRole("button", { name: /Enviar link de recuperação/i });
            await user.click(submitButton);

            await waitFor(() => {
                expect(screen.getByText(/enviamos um link para redefinir a senha/i)).toBeInTheDocument();
            });
        });

        it("should show error when request fails", async () => {
            mockRequestPasswordReset.mockRejectedValue(new Error("Failed"));
            const user = userEvent.setup();
            render(<ForgotPasswordClient />);

            const input = screen.getByPlaceholderText(/seuemail@exemplo.com/i);
            await user.type(input, "test@example.com");

            const submitButton = screen.getByRole("button", { name: /Enviar link de recuperação/i });
            await user.click(submitButton);

            await waitFor(() => {
                expect(screen.getByText(/Não foi possível enviar o e-mail/i)).toBeInTheDocument();
            });
        });
    });
});

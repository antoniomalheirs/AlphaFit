/**
 * @vitest-environment jsdom
 */
// tests/unit/components/ResetPasswordClient.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ResetPasswordClient from "@/components/ResetPasswordClient";

// Mock resetPassword
const mockResetPassword = vi.fn();
vi.mock("@/features/auth/api", () => ({
    resetPassword: (...args: any[]) => mockResetPassword(...args),
}));

// Mock useRouter
const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
    useRouter: () => ({
        push: mockPush,
    }),
}));

// Mock Button component
vi.mock("@/components/ui/button", () => ({
    Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));

// Helper to get password inputs by their placeholders
const getPasswordInputs = () => {
    return {
        password: screen.getByPlaceholderText("Mínimo 6 caracteres"),
        confirmPassword: screen.getByPlaceholderText("Digite novamente"),
    };
};

describe("ResetPasswordClient", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockResetPassword.mockResolvedValue({});
    });

    describe("Rendering", () => {
        it("should render password input fields", () => {
            render(<ResetPasswordClient token="valid-token" email="test@example.com" />);

            expect(screen.getByPlaceholderText("Mínimo 6 caracteres")).toBeInTheDocument();
            expect(screen.getByPlaceholderText("Digite novamente")).toBeInTheDocument();
        });

        it("should render submit button", () => {
            render(<ResetPasswordClient token="valid-token" email="test@example.com" />);

            expect(screen.getByRole("button", { name: /Salvar nova senha/i })).toBeInTheDocument();
        });

        it("should render link back to login", () => {
            render(<ResetPasswordClient token="valid-token" email="test@example.com" />);

            const loginLink = screen.getByRole("link", { name: /Voltar para o login/i });
            expect(loginLink).toHaveAttribute("href", "/login");
        });

        it("should show error when token/email is missing", () => {
            render(<ResetPasswordClient />);

            expect(screen.getByText(/Link inválido ou incompleto/i)).toBeInTheDocument();
        });
    });

    describe("Form Validation", () => {
        it("should show error when no token is provided", async () => {
            render(<ResetPasswordClient />);

            // The error message is shown on render when token is missing
            expect(screen.getByText(/Link inválido ou incompleto/i)).toBeInTheDocument();
        });

        it("should show error when password is too short", async () => {
            const user = userEvent.setup();
            render(<ResetPasswordClient token="token" email="test@example.com" />);

            const { password, confirmPassword } = getPasswordInputs();
            await user.type(password, "12345");
            await user.type(confirmPassword, "12345");

            const submitButton = screen.getByRole("button", { name: /Salvar nova senha/i });
            await user.click(submitButton);

            expect(screen.getByText(/pelo menos 6 caracteres/i)).toBeInTheDocument();
        });

        it("should show error when passwords do not match", async () => {
            const user = userEvent.setup();
            render(<ResetPasswordClient token="token" email="test@example.com" />);

            const { password, confirmPassword } = getPasswordInputs();
            await user.type(password, "password123");
            await user.type(confirmPassword, "different");

            const submitButton = screen.getByRole("button", { name: /Salvar nova senha/i });
            await user.click(submitButton);

            expect(screen.getByText(/As senhas não conferem/i)).toBeInTheDocument();
        });
    });

    describe("Form Submission", () => {
        it("should call resetPassword with correct params", async () => {
            const user = userEvent.setup();
            render(<ResetPasswordClient token="test-token" email="test@example.com" />);

            const { password, confirmPassword } = getPasswordInputs();
            await user.type(password, "newpassword123");
            await user.type(confirmPassword, "newpassword123");

            const submitButton = screen.getByRole("button", { name: /Salvar nova senha/i });
            await user.click(submitButton);

            await waitFor(() => {
                expect(mockResetPassword).toHaveBeenCalledWith({
                    token: "test-token",
                    email: "test@example.com",
                    password: "newpassword123",
                });
            });
        });

        it("should show success message after reset", async () => {
            const user = userEvent.setup();
            render(<ResetPasswordClient token="token" email="test@example.com" />);

            const { password, confirmPassword } = getPasswordInputs();
            await user.type(password, "newpassword123");
            await user.type(confirmPassword, "newpassword123");

            const submitButton = screen.getByRole("button", { name: /Salvar nova senha/i });
            await user.click(submitButton);

            await waitFor(() => {
                expect(screen.getByText(/Senha redefinida com sucesso/i)).toBeInTheDocument();
            });
        });

        it("should show error when reset fails", async () => {
            mockResetPassword.mockRejectedValue(new Error("Failed"));
            const user = userEvent.setup();
            render(<ResetPasswordClient token="token" email="test@example.com" />);

            const { password, confirmPassword } = getPasswordInputs();
            await user.type(password, "newpassword123");
            await user.type(confirmPassword, "newpassword123");

            const submitButton = screen.getByRole("button", { name: /Salvar nova senha/i });
            await user.click(submitButton);

            await waitFor(() => {
                expect(screen.getByText(/Não foi possível redefinir a senha/i)).toBeInTheDocument();
            });
        });

        it("should disable button when no token", () => {
            render(<ResetPasswordClient />);

            const submitButton = screen.getByRole("button", { name: /Salvar nova senha/i });
            expect(submitButton).toBeDisabled();
        });
    });
});

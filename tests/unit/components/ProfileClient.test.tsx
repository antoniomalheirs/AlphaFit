/**
 * @vitest-environment jsdom
 */
// tests/unit/components/ProfileClient.test.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProfileClient from "@/components/ProfileClient";

// Mock useMe hook
const mockMe = {
    name: "Test User",
    email: "test@example.com",
    image: "https://example.com/avatar.jpg",
    emailVerified: false,
};

vi.mock("@/features/auth/useMe", () => ({
    useMe: vi.fn(() => ({
        me: mockMe,
        loading: false,
        refresh: vi.fn().mockResolvedValue(undefined),
    })),
}));

// Mock API functions
const mockUpdateMe = vi.fn();
const mockSendEmailVerification = vi.fn();
const mockChangePassword = vi.fn();

vi.mock("@/features/auth/api", () => ({
    updateMe: (...args: any[]) => mockUpdateMe(...args),
    sendEmailVerification: (...args: any[]) => mockSendEmailVerification(...args),
    changePassword: (...args: any[]) => mockChangePassword(...args),
}));

// Mock UploadDropzone
vi.mock("@/lib/uploadthing", () => ({
    UploadDropzone: ({ onClientUploadComplete, onUploadError }: any) => (
        <div data-testid="upload-dropzone">
            <button
                data-testid="mock-upload-success"
                onClick={() => onClientUploadComplete([{ url: "https://utfs.io/f/test.jpg" }])}
            >
                Upload Success
            </button>
            <button
                data-testid="mock-upload-error"
                onClick={() => onUploadError(new Error("Upload failed"))}
            >
                Upload Error
            </button>
        </div>
    ),
}));

describe("ProfileClient", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockUpdateMe.mockResolvedValue({});
        mockSendEmailVerification.mockResolvedValue({});
        mockChangePassword.mockResolvedValue({});
    });

    describe("Rendering", () => {
        it("should render profile form with initial values", () => {
            render(
                <ProfileClient
                    initialName="Initial Name"
                    initialEmail="initial@example.com"
                    initialImage="https://example.com/img.jpg"
                />
            );

            expect(screen.getByLabelText(/Nome completo/i)).toBeInTheDocument();
            expect(screen.getByText(/Informações básicas/i)).toBeInTheDocument();
            expect(screen.getByText(/Conta ativa/i)).toBeInTheDocument();
        });

        it("should render email verification section", () => {
            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const emailVerificationTexts = screen.getAllByText(/Verificação de e-mail/i);
            expect(emailVerificationTexts.length).toBeGreaterThanOrEqual(1);
            // O status "Pendente" aparece quando e-mail não está verificado
            expect(screen.getByText(/Pendente/i)).toBeInTheDocument();
        });

        it("should render password change section", () => {
            const { container } = render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const securityTexts = screen.getAllByText(/Segurança/i);
            expect(securityTexts.length).toBeGreaterThanOrEqual(1);
            // Verify password inputs exist by querySelectorAll for password type
            const passwordInputs = container.querySelectorAll('input[type="password"]');
            expect(passwordInputs.length).toBeGreaterThanOrEqual(2);
        });

        it("should show image tab toggle with Upload and Link options", () => {
            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const uploadBtn = screen.getByRole("button", { name: /^Upload$/i });
            const linkBtn = screen.getByRole("button", { name: /^Link$/i });
            expect(uploadBtn).toBeInTheDocument();
            expect(linkBtn).toBeInTheDocument();
        });
    });

    describe("Profile Update", () => {
        it("should call updateMe when form is submitted", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const nameInput = screen.getByLabelText(/Nome completo/i);
            await user.clear(nameInput);
            await user.type(nameInput, "New Name");

            const saveButton = screen.getByRole("button", { name: /Salvar alterações/i });
            await user.click(saveButton);

            await waitFor(() => {
                expect(mockUpdateMe).toHaveBeenCalledWith(
                    expect.objectContaining({ name: "New Name" })
                );
            });
        });

        it("should show success message after profile update", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const saveButton = screen.getByRole("button", { name: /Salvar alterações/i });
            await user.click(saveButton);

            await waitFor(() => {
                expect(screen.getByText(/Perfil atualizado com sucesso/i)).toBeInTheDocument();
            });
        });

        it("should show error message when update fails", async () => {
            mockUpdateMe.mockRejectedValue(new Error("Update failed"));
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const saveButton = screen.getByRole("button", { name: /Salvar alterações/i });
            await user.click(saveButton);

            await waitFor(() => {
                expect(screen.getByText(/Não foi possível atualizar o perfil/i)).toBeInTheDocument();
            });
        });
    });

    describe("Email Verification", () => {
        it("should call sendEmailVerification when button is clicked", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const verifyButton = screen.getByRole("button", { name: /Enviar link de verificação/i });
            await user.click(verifyButton);

            await waitFor(() => {
                expect(mockSendEmailVerification).toHaveBeenCalled();
            });
        });

        it("should show success message after sending verification email", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const verifyButton = screen.getByRole("button", { name: /Enviar link de verificação/i });
            await user.click(verifyButton);

            await waitFor(() => {
                expect(screen.getByText(/Enviamos um link de verificação/i)).toBeInTheDocument();
            });
        });

        it("should show error when verification fails", async () => {
            mockSendEmailVerification.mockRejectedValue(new Error("Failed"));
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const verifyButton = screen.getByRole("button", { name: /Enviar link de verificação/i });
            await user.click(verifyButton);

            await waitFor(() => {
                expect(screen.getByText(/Não foi possível enviar o e-mail de verificação/i)).toBeInTheDocument();
            });
        });
    });

    describe("Password Change", () => {
        it("should show error when passwords do not match", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            await user.type(screen.getByLabelText(/Senha atual/i), "current123");
            await user.type(screen.getByLabelText(/^Nova senha$/i), "newpassword");
            await user.type(screen.getByLabelText(/Confirmar nova/i), "different");

            const changeButton = screen.getByRole("button", { name: /Alterar senha/i });
            await user.click(changeButton);

            await waitFor(() => {
                expect(screen.getByText(/As senhas novas não conferem/i)).toBeInTheDocument();
            });
        });

        it("should show error when new password is too short", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            await user.type(screen.getByLabelText(/Senha atual/i), "current");
            await user.type(screen.getByLabelText(/^Nova senha$/i), "12345");
            await user.type(screen.getByLabelText(/Confirmar nova/i), "12345");

            const changeButton = screen.getByRole("button", { name: /Alterar senha/i });
            await user.click(changeButton);

            await waitFor(() => {
                expect(screen.getByText(/pelo menos 6 caracteres/i)).toBeInTheDocument();
            });
        });

        it("should call changePassword with correct params on valid input", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            await user.type(screen.getByLabelText(/Senha atual/i), "currentPassword");
            await user.type(screen.getByLabelText(/^Nova senha$/i), "newPassword123");
            await user.type(screen.getByLabelText(/Confirmar nova/i), "newPassword123");

            const changeButton = screen.getByRole("button", { name: /Alterar senha/i });
            await user.click(changeButton);

            await waitFor(() => {
                expect(mockChangePassword).toHaveBeenCalledWith({
                    currentPassword: "currentPassword",
                    newPassword: "newPassword123",
                });
            });
        });

        it("should show success message after password change", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            await user.type(screen.getByLabelText(/Senha atual/i), "current123");
            await user.type(screen.getByLabelText(/^Nova senha$/i), "newpass123");
            await user.type(screen.getByLabelText(/Confirmar nova/i), "newpass123");

            const changeButton = screen.getByRole("button", { name: /Alterar senha/i });
            await user.click(changeButton);

            await waitFor(() => {
                expect(screen.getByText(/Senha alterada com sucesso/i)).toBeInTheDocument();
            });
        });

        it("should show error when required fields are empty", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const changeButton = screen.getByRole("button", { name: /Alterar senha/i });
            await user.click(changeButton);

            await waitFor(() => {
                expect(screen.getByText(/Preencha a senha atual e a nova senha/i)).toBeInTheDocument();
            });
        });
    });

    describe("Image Tab Toggle", () => {
        it("should switch to Link tab when clicked", async () => {
            const user = userEvent.setup();

            render(
                <ProfileClient
                    initialName="Test"
                    initialEmail="test@example.com"
                />
            );

            const linkTabButton = screen.getByRole("button", { name: /^Link$/i });
            await user.click(linkTabButton);

            // Should show URL input after switching to Link tab
            expect(screen.getByPlaceholderText(/https:\/\/.../i)).toBeInTheDocument();
        });
    });
});

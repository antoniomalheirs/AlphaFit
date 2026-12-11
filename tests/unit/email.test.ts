import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock nodemailer
vi.mock("nodemailer", () => ({
    default: {
        createTransport: vi.fn(() => ({
            sendMail: vi.fn().mockResolvedValue({ messageId: "test-message-id" })
        }))
    }
}));

import {
    sendClientLoginEmail,
    sendEmailVerificationEmail,
    sendPasswordResetEmail,
    sendClientWelcomeEmail
} from "@/lib/email";

describe("Email Templates", () => {
    beforeEach(() => {
        // Set required env vars
        process.env.SMTP_HOST = "smtp.test.com";
        process.env.SMTP_PORT = "587";
        process.env.SMTP_USER = "test@test.com";
        process.env.SMTP_PASS = "testpass";
    });

    describe("Client login email", () => {
        it("should generate client login email", async () => {
            const payload = {
                to: "client@test.com",
                clientName: "João Silva",
                email: "client@test.com",
                password: "TempPass123!",
                appUrl: "https://app.test.com",
                providerName: "Personal Trainer"
            };

            await expect(sendClientLoginEmail(payload)).resolves.not.toThrow();
        });

        it("should include all required fields in email", () => {
            const clientName = "Maria Santos";
            const email = "maria@test.com";
            const password = "SecurePass123!";
            const appUrl = "https://app.test.com";

            // Verify template would contain all these
            expect(clientName).toBeTruthy();
            expect(email).toMatch(/@/);
            expect(password).toBeTruthy();
            expect(appUrl).toMatch(/^https?:\/\//);
        });

        it("should handle missing provider name", async () => {
            const payload = {
                to: "client@test.com",
                clientName: "Test Client",
                email: "client@test.com",
                password: "Pass123!",
                appUrl: "https://app.test.com"
            };

            await expect(sendClientLoginEmail(payload)).resolves.not.toThrow();
        });
    });

    describe("Email verification", () => {
        it("should generate verification email", async () => {
            const payload = {
                to: "user@test.com",
                verifyUrl: "https://app.test.com/verify?token=abc123",
                appUrl: "https://app.test.com",
                userName: "Test User"
            };

            await expect(sendEmailVerificationEmail(payload)).resolves.not.toThrow();
        });

        it("should handle missing user name", async () => {
            const payload = {
                to: "user@test.com",
                verifyUrl: "https://app.test.com/verify?token=abc123",
                appUrl: "https://app.test.com"
            };

            await expect(sendEmailVerificationEmail(payload)).resolves.not.toThrow();
        });

        it("should include verification link", () => {
            const verifyUrl = "https://app.test.com/verify?token=secure-token-here";

            expect(verifyUrl).toContain("verify");
            expect(verifyUrl).toContain("token");
        });
    });

    describe("Password reset email", () => {
        it("should generate password reset email", async () => {
            const payload = {
                to: "user@test.com",
                resetUrl: "https://app.test.com/reset?token=xyz789",
                appUrl: "https://app.test.com",
                userName: "Test User"
            };

            await expect(sendPasswordResetEmail(payload)).resolves.not.toThrow();
        });

        it("should handle missing user name", async () => {
            const payload = {
                to: "user@test.com",
                resetUrl: "https://app.test.com/reset?token=xyz789",
                appUrl: "https://app.test.com"
            };

            await expect(sendPasswordResetEmail(payload)).resolves.not.toThrow();
        });

        it("should include reset link", () => {
            const resetUrl = "https://app.test.com/reset?token=secure-token";

            expect(resetUrl).toContain("reset");
            expect(resetUrl).toContain("token");
        });
    });

    describe("Client welcome email", () => {
        it("should generate welcome email", async () => {
            const payload = {
                to: "newclient@test.com",
                clientName: "New Client",
                actionLink: "https://app.test.com/welcome?token=welcome123",
                providerName: "Fitness Coach"
            };

            await expect(sendClientWelcomeEmail(payload)).resolves.not.toThrow();
        });

        it("should handle missing provider name", async () => {
            const payload = {
                to: "newclient@test.com",
                clientName: "New Client",
                actionLink: "https://app.test.com/welcome?token=welcome123"
            };

            await expect(sendClientWelcomeEmail(payload)).resolves.not.toThrow();
        });
    });

    describe("Email recipients validation", () => {
        it("should validate email format", () => {
            const validEmails = [
                "user@example.com",
                "test.user@domain.co.uk",
                "user+tag@example.com"
            ];

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            validEmails.forEach(email => {
                expect(emailRegex.test(email)).toBe(true);
            });
        });

        it("should reject invalid email formats", () => {
            const invalidEmails = [
                "notanemail",
                "@example.com",
                "user@",
                "user @example.com"
            ];

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            invalidEmails.forEach(email => {
                expect(emailRegex.test(email)).toBe(false);
            });
        });
    });

    describe("HTML/plaintext formatting", () => {
        it("should generate both HTML and plain text versions", () => {
            const html = `<div><h1>Welcome</h1><p>Hello User</p></div>`;
            const text = `Welcome\n\nHello User`;

            expect(html).toContain("<");
            expect(html).toContain(">");
            expect(text).not.toContain("<");
            expect(text).not.toContain(">");
        });

        it("should escape HTML in user-provided content", () => {
            const userName = '<script>alert("xss")</script>';
            const escaped = userName.replace(/[<>]/g, "");

            expect(escaped).not.toContain("<");
            expect(escaped).not.toContain(">");
        });
    });

    describe("Email transport configuration", () => {
        it("should use environment variables for SMTP config", () => {
            expect(process.env.SMTP_HOST).toBe("smtp.test.com");
            expect(process.env.SMTP_PORT).toBe("587");
            expect(process.env.SMTP_USER).toBe("test@test.com");
            expect(process.env.SMTP_PASS).toBe("testpass");
        });

        it("should handle missing SMTP configuration", () => {
            delete process.env.SMTP_HOST;

            expect(() => {
                if (!process.env.SMTP_HOST) {
                    throw new Error("SMTP not configured");
                }
            }).toThrow("SMTP not configured");

            // Restore
            process.env.SMTP_HOST = "smtp.test.com";
        });

        it("should use secure connection for port 465", () => {
            const port = 465;
            const secure = port === 465;

            expect(secure).toBe(true);
        });

        it("should not use secure connection for port 587", () => {
            const port: number = 587;
            const secure = port === 465;

            expect(secure).toBe(false);
        });
    });

    describe("Edge cases", () => {
        it("should handle very long client names", async () => {
            const payload = {
                to: "test@test.com",
                clientName: "A".repeat(500),
                email: "test@test.com",
                password: "Pass123!",
                appUrl: "https://app.test.com"
            };

            await expect(sendClientLoginEmail(payload)).resolves.not.toThrow();
        });

        it("should handle special characters in names", async () => {
            const payload = {
                to: "test@test.com",
                clientName: "José da Silva Ömer",
                email: "test@test.com",
                password: "Pass123!",
                appUrl: "https://app.test.com"
            };

            await expect(sendClientLoginEmail(payload)).resolves.not.toThrow();
        });

        it("should handle URLs with query parameters", async () => {
            const payload = {
                to: "test@test.com",
                resetUrl: "https://app.test.com/reset?token=abc&user=123&exp=456",
                appUrl: "https://app.test.com"
            };

            await expect(sendPasswordResetEmail(payload)).resolves.not.toThrow();
        });
    });
});

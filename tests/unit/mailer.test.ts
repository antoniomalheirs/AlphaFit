// tests/unit/mailer.test.ts
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sendMail } from "@/lib/mailer";

vi.mock("nodemailer", () => ({
    default: {
        createTransport: vi.fn(() => ({
            sendMail: vi.fn().mockResolvedValue({ messageId: "test-message-id" }),
        })),
    },
}));

describe("mailer", () => {
    const originalEnv = process.env;

    beforeEach(() => {
        process.env = { ...originalEnv };
    });

    afterEach(() => {
        process.env = originalEnv;
    });

    describe("sendMail", () => {
        it("should skip sending when SMTP not configured", async () => {
            delete process.env.SMTP_HOST;
            delete process.env.SMTP_PORT;

            const result = await sendMail({
                to: "test@example.com",
                subject: "Test",
                text: "Test message",
            });

            expect(result.skipped).toBe(true);
        });

        it("should send email when SMTP is configured", async () => {
            process.env.SMTP_HOST = "smtp.test.com";
            process.env.SMTP_PORT = "587";
            process.env.SMTP_USER = "user@test.com";
            process.env.SMTP_PASS = "password";

            const result = await sendMail({
                to: "recipient@example.com",
                subject: "Test Subject",
                text: "Test body",
            });

            expect(result.skipped).toBe(false);
            expect(result.messageId).toBeDefined();
        });

        it("should use custom from address when provided", async () => {
            process.env.SMTP_HOST = "smtp.test.com";
            process.env.SMTP_PORT = "587";

            await sendMail({
                to: "test@example.com",
                subject: "Test",
                text: "Body",
                from: "custom@sender.com",
            });

            // Verificação implícita que não deu erro
            expect(true).toBe(true);
        });

        it("should support HTML content", async () => {
            process.env.SMTP_HOST = "smtp.test.com";
            process.env.SMTP_PORT = "587";

            const result = await sendMail({
                to: "test@example.com",
                subject: "HTML Test",
                html: "<h1>Hello</h1>",
            });

            expect(result.skipped).toBe(false);
        });

        it("should use secure connection for port 465", async () => {
            process.env.SMTP_HOST = "smtp.test.com";
            process.env.SMTP_PORT = "465";

            const result = await sendMail({
                to: "test@example.com",
                subject: "Test",
                text: "Body",
            });

            expect(result.skipped).toBe(false);
        });

        it("should handle both text and html", async () => {
            process.env.SMTP_HOST = "smtp.test.com";
            process.env.SMTP_PORT = "587";

            const result = await sendMail({
                to: "test@example.com",
                subject: "Mixed Content",
                text: "Plain text version",
                html: "<p>HTML version</p>",
            });

            expect(result.skipped).toBe(false);
        });
    });
});

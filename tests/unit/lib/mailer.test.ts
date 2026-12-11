import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { sendMail } from "@/lib/mailer";
import nodemailer from "nodemailer";

// Mock do nodemailer
vi.mock("nodemailer", () => ({
    default: {
        createTransport: vi.fn().mockReturnValue({
            sendMail: vi.fn().mockResolvedValue({ messageId: "mock-message-id" }),
        }),
    },
}));

describe("mailer", () => {
    beforeEach(() => {
        vi.resetModules();
        vi.clearAllMocks();
        // Setup padrão de ENV para os testes que precisam de config
        vi.stubEnv("SMTP_HOST", "smtp.example.com");
        vi.stubEnv("SMTP_PORT", "587");
        vi.stubEnv("SMTP_USER", "user");
        vi.stubEnv("SMTP_PASS", "pass");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("should skip sending if SMTP config is missing", async () => {
        // Remover config
        vi.stubEnv("SMTP_HOST", "");
        vi.stubEnv("SMTP_PORT", "");

        const result = await sendMail({
            to: "test@example.com",
            subject: "Test",
            text: "Hello",
        });

        expect(result.skipped).toBe(true);
        expect(nodemailer.createTransport).not.toHaveBeenCalled();
    });

    it("should send email if config is present", async () => {
        const result = await sendMail({
            to: "test@example.com",
            subject: "Test",
            text: "Hello",
        });

        expect(result.skipped).toBe(false);
        expect(result.messageId).toBe("mock-message-id");
        expect(nodemailer.createTransport).toHaveBeenCalledWith(expect.objectContaining({
            host: "smtp.example.com",
            port: 587,
        }));
    });

    it("should use secure true if port 465", async () => {
        vi.stubEnv("SMTP_PORT", "465");
        // Força SMTP_SECURE vazio para evitar contaminação do .env global
        vi.stubEnv("SMTP_SECURE", "");

        await sendMail({ to: "t@e.com", subject: "s" });

        expect(nodemailer.createTransport).toHaveBeenCalledWith(expect.objectContaining({
            secure: true,
            port: 465
        }));
    });

    it("should fallback to environment FROM if not provided", async () => {
        vi.stubEnv("SMTP_FROM", "system@example.com");

        await sendMail({ to: "t@e.com", subject: "s" });

        const transport = nodemailer.createTransport({});
        expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
            from: "system@example.com"
        }));
    });

    it("should prioritize provided FROM args", async () => {
        vi.stubEnv("SMTP_FROM", "system@example.com");

        await sendMail({ to: "t@e.com", subject: "s", from: "custom@example.com" });

        const transport = nodemailer.createTransport({});
        expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
            from: "custom@example.com"
        }));
    });
});

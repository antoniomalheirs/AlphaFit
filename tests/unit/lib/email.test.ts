import { describe, it, expect, vi, beforeEach, afterAll } from 'vitest';
import {
    sendClientLoginEmail,
    sendEmailVerificationEmail,
    sendPasswordResetEmail,
    sendClientWelcomeEmail
} from '@/lib/email';
import nodemailer from 'nodemailer';

// Mock Nodemailer
vi.mock('nodemailer', () => ({
    default: {
        createTransport: vi.fn(),
    },
}));

// Mock environment variables
const env = process.env;

describe('Email Service', () => {
    let sendMailMock: any;

    beforeEach(() => {
        vi.clearAllMocks();
        process.env = { ...env }; // Reset env

        // Setup transport mock
        sendMailMock = vi.fn().mockResolvedValue({ messageId: 'test-id' });
        (nodemailer.createTransport as any).mockReturnValue({
            sendMail: sendMailMock,
        });

        // Set required env vars
        process.env.SMTP_HOST = 'smtp.test.com';
        process.env.SMTP_USER = 'user';
        process.env.SMTP_PASS = 'pass';
    });

    afterAll(() => {
        process.env = env;
    });

    describe('Environment Check', () => {
        it('should throw error if SMTP config missing', async () => {
            delete process.env.SMTP_HOST;

            await expect(sendClientLoginEmail({
                to: 'test', clientName: 'test', email: 'test', password: 'test', appUrl: 'test'
            })).rejects.toThrow(/SMTP não configurado/);
        });
    });

    describe('sendClientLoginEmail', () => {
        it('should send email with correct parameters', async () => {
            await sendClientLoginEmail({
                to: 'client@test.com',
                clientName: 'João',
                email: 'joao@test.com',
                password: 'secret-pass',
                appUrl: 'https://app.com'
            });

            expect(nodemailer.createTransport).toHaveBeenCalled();
            expect(sendMailMock).toHaveBeenCalledWith(expect.objectContaining({
                to: 'client@test.com',
                subject: 'Seus dados de acesso ao app de treinos',
                html: expect.stringContaining('João'),
            }));
            expect(sendMailMock).toHaveBeenCalledWith(expect.objectContaining({
                html: expect.stringContaining('secret-pass'),
            }));
        });
    });

    describe('sendEmailVerificationEmail', () => {
        it('should send verification link', async () => {
            const verifyUrl = 'https://app.com/verify?token=123';
            await sendEmailVerificationEmail({
                to: 'user@test.com',
                verifyUrl,
                appUrl: 'https://app.com',
                userName: 'Maria'
            });

            expect(sendMailMock).toHaveBeenCalledWith(expect.objectContaining({
                to: 'user@test.com',
                subject: 'Confirme seu endereço de e-mail',
                html: expect.stringContaining(verifyUrl),
            }));
        });
    });

    describe('sendPasswordResetEmail', () => {
        it('should send reset link', async () => {
            const resetUrl = 'https://app.com/reset?token=abc';
            await sendPasswordResetEmail({
                to: 'user@test.com',
                resetUrl,
                appUrl: 'https://app.com',
                userName: 'Pedro'
            });

            expect(sendMailMock).toHaveBeenCalledWith(expect.objectContaining({
                to: 'user@test.com',
                subject: 'Redefinição de senha',
                html: expect.stringContaining(resetUrl),
            }));
        });
    });

    describe('sendClientWelcomeEmail', () => {
        it('should send welcome/invite email', async () => {
            const actionLink = 'https://app.com/invite';
            await sendClientWelcomeEmail({
                to: 'new@test.com',
                clientName: 'Ana',
                actionLink
            });

            expect(sendMailMock).toHaveBeenCalledWith(expect.objectContaining({
                to: 'new@test.com',
                subject: 'Convite para acessar o App de Treinos',
                html: expect.stringContaining(actionLink),
            }));
        });
    });
});

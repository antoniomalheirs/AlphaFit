// src/lib/email.ts
import nodemailer from "nodemailer";

export type ClientLoginEmailPayload = {
  to: string;
  clientName: string;
  email: string;
  password: string;
  appUrl: string;
  providerName?: string | null;
};

export type EmailVerificationEmailPayload = {
  to: string;
  verifyUrl: string;
  appUrl: string;
  userName?: string | null;
};

export type PasswordResetEmailPayload = {
  to: string;
  resetUrl: string;
  appUrl: string;
  userName?: string | null;
};

export type ClientWelcomeEmailPayload = {
  to: string;
  clientName: string;
  actionLink: string;
  providerName?: string | null;
};

function getTransport() {
  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  if (!host || !user || !pass) {
    throw new Error(
      "SMTP não configurado. Defina SMTP_HOST, SMTP_PORT, SMTP_USER e SMTP_PASS nas variáveis de ambiente."
    );
  }

  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  return transport;
}

// Mantido por compatibilidade, mas recomenda-se usar o sendClientWelcomeEmail para novos acessos
export async function sendClientLoginEmail({
  to,
  clientName,
  email,
  password,
  appUrl,
  providerName,
}: ClientLoginEmailPayload) {
  const transport = getTransport();

  const fromName = providerName ?? "Seu treinador";
  const from =
    process.env.SMTP_FROM || `"${fromName}" <${process.env.SMTP_USER}>`;

  const subject = "Seus dados de acesso ao app de treinos";

  const html = `
    <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color:#111827;">
      <h1 style="font-size:20px; margin-bottom:12px;">Olá, ${clientName}!</h1>
      <p style="margin:0 0 8px 0;">
        ${fromName} criou (ou atualizou) o seu acesso ao aplicativo de treinos.
      </p>
      <p style="margin:0 0 8px 0;">Aqui estão os seus dados de login:</p>
      <ul style="margin:0 0 12px 18px; padding:0;">
        <li><strong>E-mail:</strong> ${email}</li>
        <li><strong>Senha:</strong> ${password}</li>
      </ul>
      <p style="margin:0 0 8px 0;">
        Você pode acessar pelo link:
        <a href="${appUrl}" target="_blank" rel="noopener noreferrer">${appUrl}</a>
      </p>
      <p style="margin:16px 0 4px 0;">Bons treinos! 💪</p>
      <p style="margin:0; font-size:12px; color:#6b7280;">
        Se você não reconhece este e-mail, pode ignorá-lo com segurança.
      </p>
    </div>
  `;

  const text = `Olá, ${clientName}!\n\n${fromName} criou seu acesso.\nE-mail: ${email}\nSenha: ${password}\nAcesse: ${appUrl}`;

  await transport.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
}

export async function sendEmailVerificationEmail({
  to,
  verifyUrl,
  appUrl,
  userName,
}: EmailVerificationEmailPayload) {
  const transport = getTransport();

  const displayName =
    userName && userName.trim().length > 0 ? userName.trim() : "usuário";

  const fromName = "Equipe de Treinos";
  const from =
    process.env.SMTP_FROM || `"${fromName}" <${process.env.SMTP_USER}>`;

  const subject = "Confirme seu endereço de e-mail";

  const html = `
    <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
      <h1 style="font-size: 20px; margin: 0 0 12px 0;">Olá, ${displayName} 👋</h1>
      <p style="margin: 0 0 12px 0;">
        Para confirmar seu endereço de e-mail no aplicativo de treinos, clique no botão abaixo:
      </p>
      <p style="margin: 0 0 16px 0;">
        <a href="${verifyUrl}"
           style="display:inline-block; padding:10px 16px; border-radius:999px; background:#22c55e; color:#ffffff; font-weight:600; text-decoration:none;">
          Confirmar e-mail
        </a>
      </p>
      <p style="margin: 0 0 12px 0; font-size: 13px; color:#6b7280;">
        Se o botão não funcionar, copie e cole este link no navegador:
      </p>
      <p style="margin: 0 0 16px 0; font-size: 13px; word-break: break-all;">
        <a href="${verifyUrl}" target="_blank" rel="noopener noreferrer">${verifyUrl}</a>
      </p>
      <p style="margin: 0 0 8px 0; font-size: 13px; color:#6b7280;">
        Se você não solicitou esta verificação, pode ignorar este e-mail.
      </p>
      <p style="margin: 16px 0 0 0; font-size: 12px; color:#9ca3af;">
        Acesso ao app: <a href="${appUrl}" target="_blank" rel="noopener noreferrer">${appUrl}</a>
      </p>
    </div>
  `;

  const text = `Olá, ${displayName}\n\nConfirme seu e-mail: ${verifyUrl}\n\nAcesse o app: ${appUrl}`;

  await transport.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
}

export async function sendPasswordResetEmail({
  to,
  resetUrl,
  userName,
}: PasswordResetEmailPayload) {
  const transport = getTransport();

  const displayName =
    userName && userName.trim().length > 0 ? userName.trim() : "usuário";

  const fromName = "Equipe de Treinos";
  const from =
    process.env.SMTP_FROM || `"${fromName}" <${process.env.SMTP_USER}>`;

  const subject = "Redefinição de senha";

  const html = `
    <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
      <h1 style="font-size: 20px; margin: 0 0 12px 0;">Olá, ${displayName} 👋</h1>
      <p style="margin: 0 0 12px 0;">
        Recebemos um pedido para redefinir a senha da sua conta no aplicativo de treinos.
      </p>
      <p style="margin: 0 0 12px 0;">
        Clique no botão abaixo para criar uma nova senha:
      </p>
      <p style="margin: 0 0 16px 0;">
        <a href="${resetUrl}"
           style="display:inline-block; padding:10px 16px; border-radius:999px; background:#22c55e; color:#ffffff; font-weight:600; text-decoration:none;">
          Redefinir senha
        </a>
      </p>
      <p style="margin: 0 0 12px 0; font-size: 13px; color:#6b7280;">
        Se o botão não funcionar, copie e cole este link no navegador:
      </p>
      <p style="margin: 0 0 16px 0; font-size: 13px; word-break: break-all;">
        <a href="${resetUrl}" target="_blank" rel="noopener noreferrer">${resetUrl}</a>
      </p>
      <p style="margin: 0 0 8px 0; font-size: 13px; color:#6b7280;">
        Se você não solicitou esta redefinição, pode ignorar este e-mail.
      </p>
    </div>
  `;

  const text = `Olá, ${displayName}\n\nRedefina sua senha aqui: ${resetUrl}`;

  await transport.sendMail({
    from,
    to,
    subject,
    text,
    html,
  });
}

export async function sendClientWelcomeEmail({
  to,
  clientName,
  actionLink,
  providerName,
}: ClientWelcomeEmailPayload) {
  const transport = getTransport();
  const fromName = providerName ?? "Seu treinador";
  const from =
    process.env.SMTP_FROM || `"${fromName}" <${process.env.SMTP_USER}>`;

  const subject = "Convite para acessar o App de Treinos";

  const html = `
    <div style="font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width:500px; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <h2 style="color: #15803d; margin-top:0;">Olá, ${clientName}! 👋</h2>
      <p><strong>${fromName}</strong> criou sua conta para acesso aos treinos.</p>
      <p>Para começar, clique no botão abaixo e defina sua senha de acesso:</p>
      <p style="margin: 24px 0;">
        <a href="${actionLink}" style="background:#22c55e; color:white; padding:12px 24px; text-decoration:none; border-radius:8px; font-weight:bold; display:inline-block;">
          Definir Minha Senha
        </a>
      </p>
      <p style="font-size:12px; color:#6b7280; margin-top: 24px;">
        Se o botão não funcionar, copie e cole este link no navegador:<br/>
        <a href="${actionLink}" style="color:#22c55e;">${actionLink}</a>
      </p>
      <p style="font-size:12px; color:#9ca3af; margin-top: 12px;">Este link é válido por 48 horas.</p>
    </div>
  `;

  const text = `Olá ${clientName}!\n\n${fromName} te convidou para o app.\n\nAcesse este link para criar sua senha: ${actionLink}`;

  await transport.sendMail({ from, to, subject, html, text });
}
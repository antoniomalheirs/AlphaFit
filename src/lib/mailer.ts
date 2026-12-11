import nodemailer from "nodemailer";

export type SendMailArgs = {
  to: string;
  subject: string;
  text?: string;
  html?: string;
  from?: string;
};

function hasSmtpConfig() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT);
}

/**
 * Minimal mailer.
 *
 * - If SMTP is not configured, we NO-OP (but log in dev) to avoid breaking builds.
 * - Configure with: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 */
export async function sendMail(args: SendMailArgs) {
  if (!hasSmtpConfig()) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[mailer] SMTP not configured. Skipping email to:", args.to);
    }
    return { skipped: true } as const;
  }

  const port = Number(process.env.SMTP_PORT);
  const secure = process.env.SMTP_SECURE
    ? process.env.SMTP_SECURE === "true"
    : port === 465;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
  });

  const from =
    args.from ??
    process.env.SMTP_FROM ??
    process.env.MAIL_FROM ??
    "no-reply@alphit.local";

  const info = await transporter.sendMail({
    from,
    to: args.to,
    subject: args.subject,
    text: args.text,
    html: args.html,
  });

  return { skipped: false, messageId: info.messageId } as const;
}

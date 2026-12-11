// src/types/nodemailer.d.ts
declare module "nodemailer" {
  interface SendMailOptions {
    from?: string;
    to?: string;
    subject?: string;
    text?: string;
    html?: string;
    [key: string]: unknown;
  }

  interface SentMessageInfo {
    messageId?: string;
    response?: string;
    accepted?: string[];
    rejected?: string[];
    pending?: string[];
    [key: string]: unknown;
  }

  interface Transporter {
    sendMail(mailOptions: SendMailOptions): Promise<SentMessageInfo>;
  }

  interface NodemailerModule {
    createTransport(options: unknown): Transporter;
  }

  const nodemailer: NodemailerModule;
  export = nodemailer;
}

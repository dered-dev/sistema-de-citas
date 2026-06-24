import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/** ¿Hay credenciales de correo configuradas? */
export function isEmailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

let transporter: Transporter | null = null;

function getTransporter(): Transporter | null {
  if (!isEmailConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER,
        // La App Password puede venir con espacios; los quitamos.
        pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s+/g, ""),
      },
    });
  }
  return transporter;
}

function fromAddress(): string {
  const name = process.env.MAIL_FROM_NAME || "Citas";
  return `"${name}" <${process.env.GMAIL_USER}>`;
}

export interface MailAttachment {
  filename: string;
  content: string;
  contentType?: string;
}

export interface MailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: MailAttachment[];
}

/**
 * Envía un correo. Es TOLERANTE A FALLOS: si no hay credenciales o el envío
 * falla, registra el problema y devuelve false, pero NUNCA lanza (no debe
 * romper la reserva/cancelación que lo dispara).
 */
export async function sendMail(input: MailInput): Promise<boolean> {
  const t = getTransporter();
  if (!t) {
    console.warn("[email] sin configurar (GMAIL_USER/GMAIL_APP_PASSWORD); se omite el envío");
    return false;
  }
  if (!input.to) return false;

  try {
    await t.sendMail({
      from: fromAddress(),
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      attachments: input.attachments,
    });
    return true;
  } catch (err) {
    console.error("[email] fallo al enviar:", err);
    return false;
  }
}

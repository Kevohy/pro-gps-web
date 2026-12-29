import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/**
 * Sends website messages to the Protrack inbox through Amazon SES over SMTP.
 * Settings are read from the server's environment variables while it runs,
 * never at build time (see .env.example and EMAIL.md).
 * Plain text only, so nothing a visitor types can run as HTML in the inbox.
 */

const REQUIRED = [
  "SMTP_HOST",
  "SMTP_USERNAME",
  "SMTP_PASSWORD",
  "MAIL_FROM_EMAIL",
  "MAIL_TO",
] as const;

const TIMEOUT_MS = 10_000;

// One plain address: no spaces, commas, angle brackets or line breaks.
const ADDRESS = /^[^\s@,;:<>"()[\]\\]+@[^\s@,;:<>"()[\]\\]+\.[^\s@,;:<>"()[\]\\]+$/;

const HOSTNAME = /^[a-z\d]([a-z\d.-]*[a-z\d])?$/i;
const PORT = 587;

/** What is wrong with the settings, in plain words. Never includes their values. */
export function emailConfigProblems(): string[] {
  const env = process.env;
  const problems = REQUIRED.filter((name) => !env[name]?.trim()).map(
    (name) => `${name} is missing`,
  );
  const check = (name: string, valid: (value: string) => boolean, rule: string) => {
    const value = env[name];
    if (value?.trim() && !valid(value)) problems.push(`${name} ${rule}`);
  };
  check("SMTP_HOST", (v) => HOSTNAME.test(v), "must be a server name only, without smtp:// or a port");
  check("SMTP_PORT", (v) => v === String(PORT), `must be ${PORT}`);
  for (const name of ["SMTP_USERNAME", "SMTP_PASSWORD"])
    check(name, (v) => !/[\s"']/.test(v), "must not contain spaces or quotes");
  for (const name of ["MAIL_FROM_EMAIL", "MAIL_TO"])
    check(name, (v) => ADDRESS.test(v), "must be one plain email address");
  return problems;
}

export type EmailMessage = {
  subject: string;
  text: string;
  /** The visitor's address, so "Reply" in the inbox goes to them. */
  replyTo?: string;
};

export type EmailResult =
  | { ok: true; id: string }
  | { ok: false; reason: "not-configured" | "invalid-reply-to" | "failed" };

let transport: Transporter | undefined;

function getTransport() {
  transport ??= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: PORT,
    // STARTTLS is mandatory: the connection must be encrypted before the
    // login is sent, or nothing is sent at all. Deliberately not a setting.
    secure: false,
    requireTLS: true,
    tls: { minVersion: "TLSv1.2" },
    auth: {
      user: process.env.SMTP_USERNAME,
      pass: process.env.SMTP_PASSWORD,
    },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  return transport;
}

/** Error and SMTP codes only: never the message, the login or the server's reply. */
function errorCode(error: unknown) {
  const { code, responseCode } = (error ?? {}) as {
    code?: unknown;
    responseCode?: unknown;
  };
  return [code, responseCode].filter(Boolean).join(" ") || "unknown error";
}

/** Connects, encrypts and logs in without sending anything. */
export async function verifyEmailLogin(): Promise<boolean> {
  try {
    await getTransport().verify();
    return true;
  } catch (error) {
    console.error(`[email] Login check failed: ${errorCode(error)}`);
    return false;
  }
}

/** Never throws: callers check `ok` and show the visitor a friendly message. */
export async function sendEmail({
  subject,
  text,
  replyTo,
}: EmailMessage): Promise<EmailResult> {
  const problems = emailConfigProblems();
  if (problems.length) {
    console.error(`[email] Not set up: ${problems.join("; ")}`);
    return { ok: false, reason: "not-configured" };
  }

  if (replyTo !== undefined && (replyTo.length > 254 || !ADDRESS.test(replyTo)))
    return { ok: false, reason: "invalid-reply-to" };

  try {
    const { messageId } = await getTransport().sendMail({
      from: {
        name: process.env.MAIL_FROM_NAME || "Protrack GPS Website",
        address: process.env.MAIL_FROM_EMAIL!,
      },
      to: process.env.MAIL_TO,
      replyTo,
      // One line only, so a subject can never add extra email headers.
      subject: subject.replace(/\s+/g, " ").trim().slice(0, 200),
      text,
    });
    return { ok: true, id: messageId };
  } catch (error) {
    console.error(`[email] Sending failed: ${errorCode(error)}`);
    return { ok: false, reason: "failed" };
  }
}

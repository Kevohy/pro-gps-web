import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { config, mailProblems } from "../config.ts";

/*
 * Two ways to send:
 *  - smtp: Amazon SES over SMTP, port 587, STARTTLS required, certificate checked.
 *  - dev-outbox: writes each email to a local folder instead of sending (development
 *    and automated tests only; refused when NODE_ENV=production). Putting a file named
 *    FAIL in that folder simulates SES being down; FAIL containing "uncertain"
 *    simulates a connection that drops after the message was handed over.
 */

export type OutgoingEmail = { id: string; to: string; subject: string; html: string; text: string };
export type SendResult = { messageId: string; providerId: string | null };

const TIMEOUT_MS = 15_000;
let smtp: Transporter | undefined;

function smtpTransport() {
  smtp ??= nodemailer.createTransport({
    host: config.mail.host,
    port: 587,
    secure: false,
    requireTLS: true, // STARTTLS is mandatory: no encryption, no login, nothing sent.
    tls: { minVersion: "TLSv1.2", rejectUnauthorized: true, servername: config.mail.host },
    auth: { user: config.mail.username, pass: config.mail.password },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: 30_000,
    disableFileAccess: true,
    disableUrlAccess: true,
    pool: true,
    maxConnections: 2,
  });
  return smtp;
}

export const transportKind = () => config.mail.transport;

export class SendError extends Error {
  code: string;
  responseCode?: number;
  command?: string;
  constructor(code: string, responseCode?: number, command?: string) {
    super(code);
    this.code = code;
    this.responseCode = responseCode;
    this.command = command;
  }
}

function devDir() {
  const dir = resolve(config.mail.devDir);
  mkdirSync(dir, { recursive: true });
  return dir;
}

function devFailMode(): "none" | "down" | "uncertain" {
  const f = join(devDir(), "FAIL");
  if (!existsSync(f)) return "none";
  return readFileSync(f, "utf8").includes("uncertain") ? "uncertain" : "down";
}

export async function sendMail(m: OutgoingEmail): Promise<SendResult> {
  const problems = mailProblems();
  if (problems.length) throw new SendError("NOT_CONFIGURED");

  if (config.mail.transport === "dev-outbox") {
    if (config.isProd) throw new SendError("DEV_TRANSPORT_IN_PRODUCTION");
    const mode = devFailMode();
    if (mode === "down") throw new SendError("ECONNECTION", undefined, "CONN");
    if (mode === "uncertain") throw new SendError("ETIMEDOUT", undefined, "DATA");
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const base = join(devDir(), `${stamp}-${m.id}`);
    writeFileSync(`${base}.json`, JSON.stringify({ to: m.to, subject: m.subject, text: m.text }, null, 2));
    writeFileSync(`${base}.html`, m.html);
    return { messageId: `<${m.id}@dev-outbox>`, providerId: `dev-${m.id}` };
  }

  const headers: Record<string, string> = { "X-Protrack-Notification": m.id };
  if (config.mail.configurationSet) headers["X-SES-CONFIGURATION-SET"] = config.mail.configurationSet;
  try {
    const info = await smtpTransport().sendMail({
      from: { name: config.mail.fromName, address: config.mail.fromEmail },
      to: m.to,
      replyTo: config.mail.replyTo || undefined,
      subject: m.subject.replace(/\s+/g, " ").trim().slice(0, 200),
      text: m.text,
      html: m.html,
      headers,
    });
    // SES answers "250 Ok <ses-message-id>"; that id links later delivery and bounce events.
    const providerId = /^250\s+Ok\s+(\S+)/i.exec(String(info.response ?? ""))?.[1] ?? null;
    return { messageId: info.messageId, providerId };
  } catch (e) {
    const { code, responseCode, command } = (e ?? {}) as { code?: string; responseCode?: number; command?: string };
    throw new SendError(String(code ?? "ESEND"), typeof responseCode === "number" ? responseCode : undefined, command);
  }
}

/** Connects, encrypts and logs in without sending anything. */
export async function verifyConnection(): Promise<{ ok: true } | { ok: false; code: string }> {
  const problems = mailProblems();
  if (problems.length) return { ok: false, code: "NOT_CONFIGURED" };
  if (config.mail.transport === "dev-outbox") {
    if (config.isProd) return { ok: false, code: "DEV_TRANSPORT_IN_PRODUCTION" };
    return devFailMode() === "none" ? { ok: true } : { ok: false, code: "ECONNECTION" };
  }
  try {
    await smtpTransport().verify();
    return { ok: true };
  } catch (e) {
    const { code, responseCode } = (e ?? {}) as { code?: string; responseCode?: number };
    return { ok: false, code: [code, responseCode].filter(Boolean).join(" ") || "unknown" };
  }
}

export type Outcome = "retry" | "permanent" | "uncertain";

/**
 * What a failure means:
 *  - uncertain: the connection broke while or after the message was handed over, so it
 *    may have been sent. Never retried automatically, to avoid a duplicate email.
 *  - permanent: SES refused the message or the address (5xx).
 *  - retry: nothing was handed over (cannot connect, timeout before sending, 4xx).
 */
export function classify(e: unknown): Outcome {
  const err = e as SendError;
  const rc = err.responseCode;
  if (err.code === "DEV_TRANSPORT_IN_PRODUCTION") return "permanent";
  // Missing settings or a rejected login are retried with growing delays, so emails go out once fixed.
  if (err.code === "NOT_CONFIGURED" || err.code === "EAUTH") return "retry";
  if (typeof rc === "number" && rc >= 500) return "permanent";
  if (typeof rc === "number" && rc >= 400) return "retry";
  if (err.command === "DATA" || err.command === "DATA_END" || err.command === "end of message") return "uncertain";
  return "retry";
}

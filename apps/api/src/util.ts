import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { config } from "./config.ts";

/** An error whose message is safe to show to the person who made the request. */
export class HttpError extends Error {
  status: number;
  code: string;
  /** Extra fields that are safe to return (for example the corrected total). */
  extra?: Record<string, unknown>;
  constructor(status: number, code: string, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const bad = (message: string, code = "invalid") => new HttpError(400, code, message);
export const notFound = (message = "Not found") => new HttpError(404, "not_found", message);
export const conflict = (message: string, code = "conflict") => new HttpError(409, code, message);
export const forbidden = (message = "You do not have permission to do this.") => new HttpError(403, "forbidden", message);

export const token = (bytes = 32) => randomBytes(bytes).toString("base64url");
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

const fallbackSecret = randomBytes(32).toString("hex"); // development only; production requires TRACKING_SECRET
export const hmac = (s: string) => createHmac("sha256", config.trackingSecret || fallbackSecret).update(s).digest("hex");

export function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

export const sixDigitCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** Canonical JSON so the same request always hashes the same way. */
export function stableHash(value: unknown): string {
  const norm = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(norm) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v as object).sort().map((k) => [k, norm((v as Record<string, unknown>)[k])])) : v;
  return sha256(JSON.stringify(norm(value)));
}

/* ---------------- Kenya ---------------- */

export function normaliseKenyanPhone(input: string): string | null {
  const d = input.replace(/[\s\-().]/g, "");
  const m = d.match(/^(?:\+?254|0)?([17]\d{8})$/);
  return m ? `+254${m[1]}` : null;
}

export const COUNTIES = [
  "Baringo", "Bomet", "Bungoma", "Busia", "Elgeyo-Marakwet", "Embu", "Garissa", "Homa Bay", "Isiolo", "Kajiado",
  "Kakamega", "Kericho", "Kiambu", "Kilifi", "Kirinyaga", "Kisii", "Kisumu", "Kitui", "Kwale", "Laikipia",
  "Lamu", "Machakos", "Makueni", "Mandera", "Marsabit", "Meru", "Migori", "Mombasa", "Murang'a", "Nairobi",
  "Nakuru", "Nandi", "Narok", "Nyamira", "Nyandarua", "Nyeri", "Samburu", "Siaya", "Taita-Taveta", "Tana River",
  "Tharaka-Nithi", "Trans Nzoia", "Turkana", "Uasin Gishu", "Vihiga", "Wajir", "West Pokot",
];

/* ---------------- Time (Africa/Nairobi) ---------------- */

export const TZ = "Africa/Nairobi";
const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const dateTime = new Intl.DateTimeFormat("en-KE", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const longDay = new Intl.DateTimeFormat("en-KE", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });

export const nairobiToday = (d = new Date()) => ymd.format(d);
export const nairobiYear = (d = new Date()) => Number(ymd.format(d).slice(0, 4));
export const fmtDateTime = (d: Date | string) => `${dateTime.format(new Date(d))} (Nairobi time)`;
export const fmtDay = (day: string) => longDay.format(new Date(`${day}T00:00:00Z`));
export const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const ksh = (n: number) => `KSh ${Math.round(n).toLocaleString("en-KE")}`;

/** Error codes only: never messages, logins or server replies, which could hold personal data. */
export function errorCode(e: unknown): string {
  const { code, responseCode } = (e ?? {}) as { code?: unknown; responseCode?: unknown };
  return [code, responseCode].filter(Boolean).join(" ").slice(0, 60) || "unknown";
}

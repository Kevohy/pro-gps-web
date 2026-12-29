import { mailDir } from "./setup.ts";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildApp } from "../src/app.ts";
import { hashPassword, saveAdmin } from "../src/auth.ts";
import { pool } from "../src/db.ts";
import { migrate } from "../src/migrate.ts";
import { addDays, nairobiToday } from "../src/util.ts";

export { mailDir, pool };
export const ORIGIN = "http://localhost:3007";
/** Synthetic password for the test accounts below. */
export const STAFF_PASSWORD = "test-only-password-2026";
/** The one administrator. */
export const STAFF = {
  owner: { email: "owner@test.protrack.test", name: "Test Owner" },
} as const;
export type StaffKey = keyof typeof STAFF;
/** Accounts from before the single-admin console (other roles). Kept in the data, never able to sign in. */
export const LEGACY_STAFF = {
  sales: { email: "sales@test.protrack.test", name: "Test Sales", role: "sales_admin" },
  finance: { email: "finance@test.protrack.test", name: "Test Finance", role: "finance" },
  support: { email: "support@test.protrack.test", name: "Test Support", role: "support" },
  tech1: { email: "tech1@test.protrack.test", name: "Test Tech One", role: "technician" },
} as const;

const app = buildApp();

/** Wipes the test database and rebuilds it from the migrations, with test staff. */
export async function resetDb() {
  await pool.query("drop schema if exists public cascade; create schema public;");
  await migrate(() => {});
  await saveAdmin({ ...STAFF.owner, password: STAFF_PASSWORD });
  const hash = await hashPassword(STAFF_PASSWORD);
  for (const s of Object.values(LEGACY_STAFF))
    await pool.query("insert into staff_users (email, name, role, password_hash) values ($1,$2,$3,$4)", [s.email, s.name, s.role, hash]);
  clearMail();
  setMailFailure(null);
}

let ipCounter = 1;
/** A browser: its own IP address and cookies. */
export class Client {
  cookies = new Map<string, string>();
  ip: string;
  constructor(ip?: string) {
    this.ip = ip ?? `10.0.${Math.floor(ipCounter / 250)}.${(ipCounter++ % 250) + 1}`;
  }
  async req(method: "GET" | "POST", path: string, body?: unknown, headers: Record<string, string> = {}) {
    const h: Record<string, string> = { "x-real-ip": this.ip, ...headers };
    if (method === "POST") Object.assign(h, { "content-type": "application/json", origin: ORIGIN, "x-requested-with": "protrack" }, headers);
    if (this.cookies.size) h.cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
    const res = await app.request(path, { method, headers: h, body: method === "POST" ? JSON.stringify(body ?? {}) : undefined });
    for (const c of res.headers.getSetCookie()) {
      const [pair, ...attrs] = c.split(";");
      const i = pair!.indexOf("=");
      const name = pair!.slice(0, i).trim();
      const value = pair!.slice(i + 1).trim();
      const expired = attrs.some((a) => /max-age=0\b/i.test(a.trim())) || value === "";
      if (expired) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await res.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, json, text };
  }
  get(path: string) { return this.req("GET", path); }
  post(path: string, body?: unknown, headers?: Record<string, string>) { return this.req("POST", path, body, headers); }
}

export async function staffClient(who: StaffKey) {
  const c = new Client();
  const r = await c.post("/v1/admin/login", { email: STAFF[who].email, password: STAFF_PASSWORD });
  if (r.status !== 200) throw new Error(`login ${who} failed: ${r.status} ${r.text}`);
  return c;
}

export async function staffId(who: StaffKey) {
  const r = await pool.query<{ id: string }>("select id from staff_users where email = $1", [STAFF[who].email]);
  return r.rows[0]!.id;
}

let keyCounter = 0;
export const newKey = () => `test-key-${Date.now()}-${++keyCounter}-abcdefgh`;

export function orderBody(over: Record<string, unknown> = {}) {
  return {
    idempotencyKey: newKey(),
    customer: { name: "Test Buyer", phone: "0712000001", email: "buyer@example.com" },
    address: { county: "Nairobi", town: "Westlands", location: "Test Plaza, Ring Road" },
    items: [{ slug: "standard-gps-tracker", qty: 1 }],
    fulfilment: "delivery",
    install: "technician",
    payment: "mpesa",
    ...over,
  };
}

export const day = (n: number) => addDays(nairobiToday(), n);

export function bookingBody(over: Record<string, unknown> = {}) {
  return {
    idempotencyKey: newKey(),
    customer: { name: "Test Booker", phone: "0712000002", email: "booker@example.com" },
    service: "basic-gps-tracker",
    vehicle: { type: "Car or SUV", make: "Toyota", model: "Probox", reg: "KDA 123A" },
    address: { county: "Nairobi", town: "Kilimani", location: "Test Court, Gate B", place: "home" },
    preferred: { date: day(3), slot: "morning" },
    ...over,
  };
}

export async function orderId(reference: string) {
  const r = await pool.query<{ id: string }>("select id from orders where reference = $1", [reference]);
  return r.rows[0]!.id;
}
export async function bookingId(reference: string) {
  const r = await pool.query<{ id: string }>("select id from bookings where reference = $1", [reference]);
  return r.rows[0]!.id;
}

/* ---- The dev-outbox mail folder ---- */

export type Mail = { to: string; subject: string; text: string };
export function mails(): Mail[] {
  return readdirSync(mailDir).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(mailDir, f), "utf8")) as Mail);
}
export function clearMail() {
  for (const f of readdirSync(mailDir)) if (f !== "FAIL") rmSync(join(mailDir, f));
}
/** Simulates an SMTP outage ("down") or a connection lost mid-send ("uncertain"). */
export function setMailFailure(mode: "down" | "uncertain" | null) {
  const f = join(mailDir, "FAIL");
  if (mode) writeFileSync(f, mode);
  else rmSync(f, { force: true });
}
export function trackingCode(to: string) {
  const m = mails().filter((x) => x.to === to && /tracking code/i.test(x.subject)).at(-1);
  return m?.text.match(/Code: (\d{6})/)?.[1];
}

export async function emailJobs(where = "true", values: unknown[] = []) {
  const r = await pool.query<{ id: string; category: string; audience: string; recipient: string; status: string; attempts: number; last_error_code: string | null; subject: string }>(
    `select id, category, audience, recipient, status, attempts, last_error_code, subject from email_notifications where ${where} order by created_at, category`,
    values,
  );
  return r.rows;
}

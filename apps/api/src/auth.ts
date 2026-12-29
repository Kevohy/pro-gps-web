import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { one, pool } from "./db.ts";
import { ROLES, type Role } from "./domain.ts";
import { config } from "./config.ts";
import { decryptSecret, encryptSecret, newSecret, otpauthUri, verifyCode } from "./mfa.ts";
import { activity } from "./records.ts";
import { HttpError, sha256, token } from "./util.ts";

/*
 * Staff sign-in. Passwords are stored as scrypt hashes. A sign-in creates a random
 * session token: the browser keeps it in an HttpOnly cookie, the database keeps only
 * its SHA-256. Every admin request is checked here on the server.
 */

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
const PARAMS = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 32, PARAMS);
  return `scrypt$${PARAMS.N}$${PARAMS.r}$${PARAMS.p}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [alg, n, r, p, salt, key] = stored.split("$");
  if (alg !== "scrypt") return false;
  const want = Buffer.from(key, "base64");
  const got = await scrypt(pw, Buffer.from(salt, "base64"), want.length, { N: Number(n), r: Number(r), p: Number(p), maxmem: PARAMS.maxmem });
  return got.length === want.length && timingSafeEqual(got, want);
}

export function passwordProblem(pw: string) {
  if (pw.length < 12) return "Use at least 12 characters.";
  if (pw.length > 200) return "That password is too long.";
  if (!/[a-z]/i.test(pw) || !/\d/.test(pw)) return "Use letters and numbers.";
  return null;
}

export type StaffSession = { id: string; name: string; email: string; role: Role; tokenHash: string; authenticatedAt: Date };

const SESSION_HOURS = 12;
const IDLE_MINUTES = 120;
const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;

// A dummy hash so an unknown email takes as long as a wrong password.
let dummyHash: Promise<string> | undefined;

const badLogin = () => new HttpError(401, "bad_login", "Email or password is wrong.");

type StaffRow = { id: string; name: string; email: string; role: Role; password_hash: string; active: boolean; locked_until: Date | null; failed_logins: number; totp_secret_enc: string | null; totp_last_step: number | null };

async function countFailure(u: StaffRow, ip: string, reason: string) {
  await pool.query(
    `update staff_users set failed_logins = failed_logins + 1,
       locked_until = case when failed_logins + 1 >= $2 then now() + make_interval(mins => $3) else locked_until end where id = $1`,
    [u.id, LOCK_AFTER, LOCK_MINUTES],
  );
  await activity(pool, { type: "staff", id: u.id, name: u.name, ip }, "staff.login_failed", { type: "staff", id: u.id }, { reason }, "failure");
}

/** Checks the second step. Returns false if a code is needed and is missing or wrong. */
async function secondStep(u: StaffRow, code: string | undefined) {
  if (!u.totp_secret_enc) return true;
  if (!code) return false;
  const step = verifyCode(decryptSecret(u.totp_secret_enc), code.trim(), u.totp_last_step === null ? null : Number(u.totp_last_step));
  if (step === null) return false;
  // Saves the step so the same code cannot be used again.
  const r = await pool.query(`update staff_users set totp_last_step = $2 where id = $1 and (totp_last_step is null or totp_last_step < $2)`, [u.id, step]);
  return r.rowCount === 1;
}

export async function login(email: string, password: string, ip: string, userAgent: string, code?: string) {
  const u = await one<StaffRow>(
    pool, `select id, name, email, role, password_hash, active, locked_until, failed_logins, totp_secret_enc, totp_last_step from staff_users where lower(email) = lower($1)`, [email]);
  if (!u) {
    dummyHash ??= hashPassword(token());
    await verifyPassword(password, await dummyHash);
    throw badLogin();
  }
  if (u.locked_until && u.locked_until > new Date()) throw new HttpError(429, "locked", "Too many wrong passwords. Try again in 15 minutes.");
  const ok = await verifyPassword(password, u.password_hash);
  if (!ok || !u.active) {
    await countFailure(u, ip, u.active ? "password" : "inactive");
    throw badLogin();
  }
  if (u.totp_secret_enc) {
    // Right password, code still needed: ask for it (not counted as a failure).
    if (!code) throw new HttpError(401, "mfa_required", "Enter the 6-digit code from your authenticator app.");
    if (!(await secondStep(u, code))) {
      await countFailure(u, ip, "mfa_code");
      throw new HttpError(401, "mfa_wrong", "That code is wrong or was already used. Wait for a new code and try again.");
    }
  } else if (config.mfaRequiredRoles.includes(u.role)) {
    await activity(pool, { type: "staff", id: u.id, name: u.name, ip }, "staff.login_failed", { type: "staff", id: u.id }, { reason: "mfa_not_set_up" }, "denied");
    throw new HttpError(403, "mfa_setup_required", "Your account needs two-step sign-in. Ask the system administrator to set it up for you.");
  }
  const t = token();
  await pool.query(`update staff_users set failed_logins = 0, locked_until = null, last_login_at = now() where id = $1`, [u.id]);
  await pool.query(
    `insert into staff_sessions (token_hash, staff_id, expires_at, ip, user_agent) values ($1,$2, now() + make_interval(hours => $3), $4, $5)`,
    [sha256(t), u.id, SESSION_HOURS, ip.slice(0, 64), userAgent.slice(0, 200)],
  );
  await activity(pool, { type: "staff", id: u.id, name: u.name, ip }, "staff.login", { type: "staff", id: u.id });
  return { token: t, maxAgeSeconds: SESSION_HOURS * 3600, staff: { id: u.id, name: u.name, email: u.email, role: u.role } };
}

/** Returns the signed-in staff member, or null. Sessions end after 12 hours, or 2 hours unused. */
export async function session(t: string | undefined): Promise<StaffSession | null> {
  if (!t || t.length > 100) return null;
  const h = sha256(t);
  const s = await one<{ id: string; name: string; email: string; role: Role; authenticated_at: Date }>(
    pool,
    `update staff_sessions ss set last_seen_at = now()
       from staff_users u
      where ss.token_hash = $1 and u.id = ss.staff_id and u.active and ss.revoked_at is null
        and ss.expires_at > now() and ss.last_seen_at > now() - make_interval(mins => $2)
      returning u.id, u.name, u.email, u.role, ss.authenticated_at`,
    [h, IDLE_MINUTES],
  );
  return s ? { id: s.id, name: s.name, email: s.email, role: s.role, tokenHash: h, authenticatedAt: s.authenticated_at } : null;
}

/** Sensitive actions (payments, refunds, prices, promo codes) need a recent sign-in. */
export function requireRecentSignIn(s: StaffSession) {
  if (Date.now() - s.authenticatedAt.getTime() > config.reauthMinutes * 60_000)
    throw new HttpError(403, "reauth_required", "For your security, confirm your password to continue.");
}

/** Confirms the password (and code, if set up) again for the current session. */
export async function reauthenticate(s: StaffSession, password: string, code: string | undefined, ip: string) {
  const u = (await one<StaffRow>(pool, `select id, name, email, role, password_hash, active, locked_until, failed_logins, totp_secret_enc, totp_last_step from staff_users where id = $1`, [s.id]))!;
  if (u.locked_until && u.locked_until > new Date()) throw new HttpError(429, "locked", "Too many wrong passwords. Try again in 15 minutes.");
  if (!(await verifyPassword(password, u.password_hash))) {
    await countFailure(u, ip, "reauth_password");
    throw new HttpError(401, "bad_password", "That password is wrong.");
  }
  if (u.totp_secret_enc && !(await secondStep(u, code))) {
    await countFailure(u, ip, "reauth_code");
    throw new HttpError(401, code ? "mfa_wrong" : "mfa_required", "Enter a current 6-digit code from your authenticator app.");
  }
  await pool.query(`update staff_sessions set authenticated_at = now() where token_hash = $1`, [s.tokenHash]);
  await activity(pool, { type: "staff", id: u.id, name: u.name, ip }, "staff.reauthenticated", { type: "staff", id: u.id });
}

/** Turns on two-step sign-in. Returns the secret and setup link, shown once. Signs out old sessions. */
export async function enableMfa(email: string) {
  const secret = newSecret();
  const r = await one<{ id: string; email: string }>(pool, `update staff_users set totp_secret_enc = $2, totp_last_step = null, updated_at = now() where lower(email) = lower($1) returning id, email`, [email, encryptSecret(secret)]);
  if (!r) throw new Error("No staff account with that email.");
  await pool.query(`update staff_sessions set revoked_at = now() where staff_id = $1 and revoked_at is null`, [r.id]);
  await activity(pool, { type: "system", name: "Command line" }, "staff.mfa_enabled", { type: "staff", id: r.id });
  return { secret, uri: otpauthUri(r.email, secret) };
}

export async function disableMfa(email: string) {
  const r = await one<{ id: string }>(pool, `update staff_users set totp_secret_enc = null, totp_last_step = null, updated_at = now() where lower(email) = lower($1) returning id`, [email]);
  if (!r) throw new Error("No staff account with that email.");
  await pool.query(`update staff_sessions set revoked_at = now() where staff_id = $1 and revoked_at is null`, [r.id]);
  await activity(pool, { type: "system", name: "Command line" }, "staff.mfa_disabled", { type: "staff", id: r.id });
}

export async function logout(tokenHash: string) {
  await pool.query(`update staff_sessions set revoked_at = now() where token_hash = $1`, [tokenHash]);
}

export async function createStaff(x: { email: string; name: string; role: string; password: string }) {
  if (!ROLES.includes(x.role as Role)) throw new Error(`Role must be one of: ${ROLES.join(", ")}`);
  const problem = passwordProblem(x.password);
  if (problem) throw new Error(problem);
  const hash = await hashPassword(x.password);
  const r = await one<{ id: string }>(
    pool,
    `insert into staff_users (email, name, role, password_hash) values (lower($1),$2,$3,$4)
     on conflict ((lower(email))) do update set name = excluded.name, role = excluded.role, password_hash = excluded.password_hash, active = true, failed_logins = 0, locked_until = null, updated_at = now()
     returning id`,
    [x.email, x.name, x.role, hash],
  );
  await pool.query(`update staff_sessions set revoked_at = now() where staff_id = $1 and revoked_at is null`, [r!.id]);
  await activity(pool, { type: "system", name: "Command line" }, "staff.account_saved", { type: "staff", id: r!.id }, { role: x.role });
  return r!.id;
}

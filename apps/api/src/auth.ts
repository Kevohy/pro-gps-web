import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { one, pool } from "./db.ts";
import { ADMIN_ROLE } from "./domain.ts";
import { config } from "./config.ts";
import { decryptSecret, encryptSecret, newSecret, otpauthUri, verifyCode } from "./mfa.ts";
import { activity } from "./records.ts";
import { HttpError, sha256, token } from "./util.ts";

/*
 * Administrator sign-in. The console has ONE administrator: the oldest active
 * super_admin account. No other account can sign in, whatever its role (older staff
 * rows are kept only for history). Passwords are stored as scrypt hashes. A sign-in creates a random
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

export type StaffSession = { id: string; name: string; email: string; tokenHash: string; authenticatedAt: Date };

/** SQL for the id of the one administrator allowed to sign in. */
const PRIMARY_ADMIN = `(select id from staff_users where role = '${ADMIN_ROLE}' and active order by created_at, id limit 1)`;

const SESSION_HOURS = 12;
const IDLE_MINUTES = 120;
const LOCK_AFTER = 5;
const LOCK_MINUTES = 15;

// A dummy hash so an unknown email takes as long as a wrong password.
let dummyHash: Promise<string> | undefined;

const badLogin = () => new HttpError(401, "bad_login", "Email or password is wrong.");

type StaffRow = { id: string; name: string; email: string; password_hash: string; active: boolean; locked_until: Date | null; failed_logins: number; totp_secret_enc: string | null; totp_last_step: number | null };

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
  const u = await one<StaffRow & { admin: boolean }>(
    pool, `select id, name, email, password_hash, active, locked_until, failed_logins, totp_secret_enc, totp_last_step, id = ${PRIMARY_ADMIN} as admin
             from staff_users where lower(email) = lower($1)`, [email]);
  if (!u) {
    dummyHash ??= hashPassword(token());
    await verifyPassword(password, await dummyHash);
    throw badLogin();
  }
  if (u.locked_until && u.locked_until > new Date()) throw new HttpError(429, "locked", "Too many wrong passwords. Try again in 15 minutes.");
  const ok = await verifyPassword(password, u.password_hash);
  if (!ok || !u.active || !u.admin) {
    // Same answer for every refusal, so it does not reveal which accounts exist.
    await countFailure(u, ip, !ok ? "password" : !u.active ? "inactive" : "not_administrator");
    throw badLogin();
  }
  if (u.totp_secret_enc) {
    // Right password, code still needed: ask for it (not counted as a failure).
    if (!code) throw new HttpError(401, "mfa_required", "Enter the 6-digit code from your authenticator app.");
    if (!(await secondStep(u, code))) {
      await countFailure(u, ip, "mfa_code");
      throw new HttpError(401, "mfa_wrong", "That code is wrong or was already used. Wait for a new code and try again.");
    }
  } else if (config.mfaRequired) {
    await activity(pool, { type: "staff", id: u.id, name: u.name, ip }, "staff.login_failed", { type: "staff", id: u.id }, { reason: "mfa_not_set_up" }, "denied");
    throw new HttpError(403, "mfa_setup_required", "Two-step sign-in is not set up yet. Set it up from the server terminal (scripts/staff-mfa.ts), then sign in.");
  }
  const t = token();
  await pool.query(`update staff_users set failed_logins = 0, locked_until = null, last_login_at = now() where id = $1`, [u.id]);
  await pool.query(
    `insert into staff_sessions (token_hash, staff_id, expires_at, ip, user_agent) values ($1,$2, now() + make_interval(hours => $3), $4, $5)`,
    [sha256(t), u.id, SESSION_HOURS, ip.slice(0, 64), userAgent.slice(0, 200)],
  );
  await activity(pool, { type: "staff", id: u.id, name: u.name, ip }, "staff.login", { type: "staff", id: u.id });
  return { token: t, maxAgeSeconds: SESSION_HOURS * 3600, staff: { id: u.id, name: u.name, email: u.email } };
}

/** Returns the signed-in administrator, or null. Sessions end after 12 hours, or 2 hours unused. */
export async function session(t: string | undefined): Promise<StaffSession | null> {
  if (!t || t.length > 100) return null;
  const h = sha256(t);
  const s = await one<{ id: string; name: string; email: string; authenticated_at: Date }>(
    pool,
    `update staff_sessions ss set last_seen_at = now()
       from staff_users u
      where ss.token_hash = $1 and u.id = ss.staff_id and u.active and ss.revoked_at is null
        and u.id = ${PRIMARY_ADMIN}
        and ss.expires_at > now() and ss.last_seen_at > now() - make_interval(mins => $2)
      returning u.id, u.name, u.email, ss.authenticated_at`,
    [h, IDLE_MINUTES],
  );
  return s ? { id: s.id, name: s.name, email: s.email, tokenHash: h, authenticatedAt: s.authenticated_at } : null;
}

/** Sensitive actions (payments, refunds, prices, promo codes) need a recent sign-in. */
export function requireRecentSignIn(s: StaffSession) {
  if (Date.now() - s.authenticatedAt.getTime() > config.reauthMinutes * 60_000)
    throw new HttpError(403, "reauth_required", "For your security, confirm your password to continue.");
}

/** Confirms the password (and code, if set up) again for the current session. */
export async function reauthenticate(s: StaffSession, password: string, code: string | undefined, ip: string) {
  const u = (await one<StaffRow>(pool, `select id, name, email, password_hash, active, locked_until, failed_logins, totp_secret_enc, totp_last_step from staff_users where id = $1`, [s.id]))!;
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

/**
 * Creates the administrator, or resets its password (account recovery from the server
 * terminal). Refuses a second administrator: once the primary one exists, only that
 * email is accepted. Signs out every session of the account.
 */
export async function saveAdmin(x: { email: string; name: string; password: string }) {
  const problem = passwordProblem(x.password);
  if (problem) throw new Error(problem);
  const current = await one<{ id: string; email: string }>(pool, `select id, email from staff_users where id = ${PRIMARY_ADMIN}`);
  if (current && current.email.toLowerCase() !== x.email.trim().toLowerCase())
    throw new Error(`An administrator already exists (${current.email}). Only one is allowed. To reset its password, run this again with that email.`);
  const other = await one(pool, `select 1 from staff_users where lower(email) = lower($1) and role <> '${ADMIN_ROLE}'`, [x.email]);
  if (other) throw new Error("That email belongs to an older staff account. Use a different email for the administrator.");
  const hash = await hashPassword(x.password);
  const r = await one<{ id: string; created: boolean }>(
    pool,
    `insert into staff_users (email, name, role, password_hash) values (lower($1),$2,'${ADMIN_ROLE}',$3)
     on conflict ((lower(email))) do update set name = excluded.name, password_hash = excluded.password_hash, active = true, failed_logins = 0, locked_until = null, updated_at = now()
     returning id, (xmax = 0) as created`,
    [x.email.trim(), x.name.trim(), hash],
  );
  await pool.query(`update staff_sessions set revoked_at = now() where staff_id = $1 and revoked_at is null`, [r!.id]);
  await activity(pool, { type: "system", name: "Command line" }, r!.created ? "staff.admin_created" : "staff.password_reset", { type: "staff", id: r!.id });
  return { id: r!.id, created: r!.created };
}

/* ---------------- My account ---------------- */

/** A short, stable id for a session, so the page never sees the token or its hash. */
const SESSION_ID = `left(md5(token_hash), 16)`;

/** Changes the password. Needs the current password (and a code, if set up). Signs out every other device. */
export async function changePassword(s: StaffSession, current: string, code: string | undefined, next: string, ip: string) {
  const problem = passwordProblem(next);
  if (problem) throw new HttpError(400, "weak_password", problem);
  if (next === current) throw new HttpError(400, "same_password", "Choose a password you have not used here before.");
  await reauthenticate(s, current, code, ip);
  await pool.query(`update staff_users set password_hash = $2, updated_at = now() where id = $1`, [s.id, await hashPassword(next)]);
  await pool.query(`update staff_sessions set revoked_at = now() where staff_id = $1 and token_hash <> $2 and revoked_at is null`, [s.id, s.tokenHash]);
  await activity(pool, { type: "staff", id: s.id, name: s.name, ip }, "staff.password_changed", { type: "staff", id: s.id });
}

/** Devices that are signed in now. */
export async function activeSessions(s: StaffSession) {
  const rows = await pool.query<{ id: string; created_at: Date; last_seen_at: Date; expires_at: Date; ip: string | null; user_agent: string | null; current: boolean }>(
    `select ${SESSION_ID} as id, created_at, last_seen_at, expires_at, ip, user_agent, token_hash = $2 as current
       from staff_sessions
      where staff_id = $1 and revoked_at is null and expires_at > now() and last_seen_at > now() - make_interval(mins => $3)
      order by last_seen_at desc`,
    [s.id, s.tokenHash, IDLE_MINUTES],
  );
  return rows.rows.map((r) => ({ id: r.id, signedInAt: r.created_at, lastSeenAt: r.last_seen_at, expiresAt: r.expires_at, ip: r.ip ?? undefined, device: r.user_agent ?? undefined, current: r.current }));
}

/** Signs out one device. */
export async function revokeSession(s: StaffSession, id: string, ip: string) {
  const r = await pool.query(`update staff_sessions set revoked_at = now() where staff_id = $1 and ${SESSION_ID} = $2 and revoked_at is null`, [s.id, id]);
  if (!r.rowCount) throw new HttpError(404, "not_found", "That session has already ended.");
  await activity(pool, { type: "staff", id: s.id, name: s.name, ip }, "staff.session_revoked", { type: "staff", id: s.id });
}

/** Signs out every device, this one included. */
export async function revokeAllSessions(s: StaffSession, ip: string) {
  await pool.query(`update staff_sessions set revoked_at = now() where staff_id = $1 and revoked_at is null`, [s.id]);
  await activity(pool, { type: "staff", id: s.id, name: s.name, ip }, "staff.signed_out_everywhere", { type: "staff", id: s.id });
}

const SECURITY_EVENTS = [
  "staff.login", "staff.login_failed", "staff.logout", "staff.reauthenticated", "staff.password_changed", "staff.password_reset",
  "staff.session_revoked", "staff.signed_out_everywhere", "staff.mfa_enabled", "staff.mfa_disabled", "staff.admin_created",
];

/** Sign-ins, failed attempts and security changes for this account, newest first. */
export async function loginHistory(s: StaffSession) {
  const rows = await pool.query<{ id: string; created_at: Date; action: string; outcome: string; ip: string | null; detail: { reason?: string } | null }>(
    `select id::text, created_at, action, outcome, ip, detail from activity_log
      where entity_type = 'staff' and entity_id = $1 and action = any($2) order by activity_log.id desc limit 100`,
    [s.id, SECURITY_EVENTS],
  );
  return rows.rows.map((r) => ({ id: r.id, at: r.created_at, event: r.action, outcome: r.outcome, ip: r.ip ?? undefined, reason: r.detail?.reason }));
}

/** What the My Account page shows. */
export async function accountOverview(s: StaffSession) {
  const u = (await one<{ created_at: Date; last_login_at: Date | null; updated_at: Date; mfa: boolean }>(
    pool, `select created_at, last_login_at, updated_at, totp_secret_enc is not null as mfa from staff_users where id = $1`, [s.id]))!;
  return {
    name: s.name, email: s.email, createdAt: u.created_at, mfaEnabled: u.mfa, mfaRequired: config.mfaRequired,
    sessionHours: SESSION_HOURS, idleMinutes: IDLE_MINUTES, lockAfter: LOCK_AFTER, lockMinutes: LOCK_MINUTES, reauthMinutes: config.reauthMinutes,
    sessions: await activeSessions(s),
    history: await loginHistory(s),
  };
}

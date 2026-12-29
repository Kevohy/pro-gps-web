import { config } from "./config.ts";
import { one, pool } from "./db.ts";
import { render } from "./email/templates.ts";
import { sendMail } from "./email/transport.ts";
import { customerBooking } from "./bookings.ts";
import { customerOrder } from "./orders.ts";
import { HttpError, hmac, safeEqualHex, sha256, sixDigitCode, token, errorCode } from "./util.ts";

/*
 * Tracking without an account: reference + email address + a 6-digit code sent to
 * that email. The reply never says whether the reference and email matched, so a
 * reference alone reveals nothing. Codes are stored only as HMACs.
 */

export type Kind = "order" | "booking";

export const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const SESSION_MINUTES = 30;
const LIMITS = { perIpHour: 10, perReferenceHour: 5, resendSeconds: 60 };

const tooMany = (msg: string) => new HttpError(429, "rate_limited", msg);

export function maskEmail(email: string) {
  const [user, domain] = email.split("@");
  if (!domain) return "your email";
  const shown = user.length <= 2 ? user[0] : `${user[0]}${"•".repeat(Math.min(6, user.length - 2))}${user.at(-1)}`;
  return `${shown}@${domain}`;
}

export async function requestCode(kind: Kind, reference: string, email: string, ip: string) {
  const ipHash = hmac(`ip:${ip}`);
  const ref = reference.trim().toUpperCase();
  const mail = email.trim().toLowerCase();

  const counts = await one<{ ip: number; ref: number; recent: number }>(
    pool,
    `select
       (select count(*) from tracking_challenges where ip_hash = $1 and created_at > now() - interval '1 hour') as ip,
       (select count(*) from tracking_challenges where upper(reference) = $2 and created_at > now() - interval '1 hour') as ref,
       (select count(*) from tracking_challenges where upper(reference) = $2 and email = $3 and created_at > now() - make_interval(secs => $4)) as recent`,
    [ipHash, ref, mail, LIMITS.resendSeconds],
  );
  if (counts!.recent > 0) throw tooMany("We just sent a code. Wait a minute before asking for another one.");
  if (counts!.ip >= LIMITS.perIpHour || counts!.ref >= LIMITS.perReferenceHour) throw tooMany("Too many code requests. Please try again in an hour, or contact us.");

  const table = kind === "order" ? "orders" : "bookings";
  const match = await one<{ id: string; reference: string }>(pool, `select id, reference from ${table} where reference = $1 and lower(customer_email) = $2`, [ref, mail]);

  const code = sixDigitCode();
  const challenge = await one<{ id: string }>(
    pool,
    `insert into tracking_challenges (kind, entity_id, reference, email, code_hash, max_attempts, expires_at, ip_hash)
     values ($1,$2,$3,$4,'pending',$5, now() + make_interval(mins => $6), $7) returning id`,
    [kind, match?.id ?? null, ref, mail, MAX_ATTEMPTS, CODE_MINUTES, ipHash],
  );
  await pool.query(`update tracking_challenges set code_hash = $2 where id = $1`, [challenge!.id, hmac(`code:${challenge!.id}:${code}`)]);

  if (match) {
    // Sent straight away (not through the queue) so the code itself is never stored.
    const msg = render("tracking_code", { kind: "code", code, reference: match.reference, minutes: CODE_MINUTES });
    const row = await one<{ id: string }>(
      pool,
      `insert into email_notifications (dedupe_key, category, audience, recipient, subject, ${kind}_id, payload, status, attempts, send_started_at)
       values ($1,'tracking_code','customer',$2,$3,$4,'{"kind":"code","note":"code not stored"}','processing',1, now()) returning id`,
      [`code:${challenge!.id}`, mail, msg.subject, match.id],
    );
    try {
      const r = await sendMail({ id: row!.id, to: mail, ...msg });
      await pool.query(`update email_notifications set status = 'accepted', accepted_at = now(), provider_message_id = $2, updated_at = now() where id = $1`, [row!.id, r.providerId ?? r.messageId]);
      await pool.query(`insert into email_delivery_events (notification_id, event, detail) values ($1,'accepted',$2)`, [row!.id, config.mail.transport === "smtp" ? "Accepted by Amazon SES" : "Written to the local development outbox (not sent)"]);
    } catch (e) {
      const code = errorCode(e);
      await pool.query(`update email_notifications set status = 'failed', last_error_code = $2, updated_at = now() where id = $1`, [row!.id, code]);
      await pool.query(`insert into email_delivery_events (notification_id, event, smtp_code) values ($1,'failed',$2)`, [row!.id, code]);
      console.error(`[tracking] Code email failed: ${code}`);
    }
  }
  // Same answer either way: never reveals whether the details matched.
  return { challengeId: challenge!.id, sentTo: maskEmail(mail), expiresInMinutes: CODE_MINUTES };
}

const WRONG = "That code is wrong or has expired. Check the latest email, or ask for a new code.";

export async function verifyCode(challengeId: string, code: string) {
  if (!/^[0-9a-f-]{36}$/i.test(challengeId) || !/^\d{6}$/.test(code)) throw new HttpError(400, "wrong_code", WRONG);
  // Count the attempt first, atomically, so parallel guesses cannot exceed the limit.
  const ch = await one<{ id: string; kind: Kind; entity_id: string | null; code_hash: string; reference: string }>(
    pool,
    `update tracking_challenges set attempts = attempts + 1
      where id = $1 and consumed_at is null and expires_at > now() and attempts < max_attempts
      returning id, kind, entity_id, code_hash, reference`,
    [challengeId],
  );
  if (!ch || !ch.entity_id || !safeEqualHex(ch.code_hash, hmac(`code:${ch.id}:${code}`))) throw new HttpError(400, "wrong_code", WRONG);
  const used = await one(pool, `update tracking_challenges set consumed_at = now() where id = $1 and consumed_at is null returning id`, [ch.id]);
  if (!used) throw new HttpError(400, "wrong_code", WRONG);

  const t = token();
  await pool.query(`insert into tracking_sessions (token_hash, kind, entity_id, expires_at) values ($1,$2,$3, now() + make_interval(mins => $4))`, [sha256(t), ch.kind, ch.entity_id, SESSION_MINUTES]);
  return { token: t, kind: ch.kind, reference: ch.reference, maxAgeSeconds: SESSION_MINUTES * 60 };
}

export async function sessionEntity(kind: Kind, t: string | undefined) {
  if (!t || t.length > 100) return null;
  const s = await one<{ entity_id: string }>(pool, `select entity_id from tracking_sessions where token_hash = $1 and kind = $2 and expires_at > now()`, [sha256(t), kind]);
  return s?.entity_id ?? null;
}

export async function tracked(kind: Kind, t: string | undefined) {
  const id = await sessionEntity(kind, t);
  if (!id) return null;
  return kind === "order" ? customerOrder(pool, id) : customerBooking(pool, id);
}

export async function endSession(t: string | undefined) {
  if (t) await pool.query(`delete from tracking_sessions where token_hash = $1`, [sha256(t)]);
}

/** The browser that placed an order or booking may see it for 7 days without a code. */
export async function placedEntity(kind: Kind, cookie: string | undefined) {
  const [id, t] = (cookie ?? "").split(".");
  if (!id || !t || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const table = kind === "order" ? "orders" : "bookings";
  const r = await one<{ id: string }>(pool, `select id from ${table} where id = $1 and confirmation_token_hash = $2 and confirmation_expires_at > now()`, [id, sha256(t)]);
  return r?.id ?? null;
}

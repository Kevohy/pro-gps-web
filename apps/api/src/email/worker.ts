import { hostname } from "node:os";
import { config, isPlainAddress } from "../config.ts";
import { one, pool, q, tx } from "../db.ts";
import { addDays, nairobiToday, token } from "../util.ts";
import { queueBookingCustomerEmail } from "./outbox.ts";
import { render, type Category, type Payload } from "./templates.ts";
import { classify, sendMail, SendError, verifyConnection } from "./transport.ts";

/*
 * Background email worker.
 *  - Claims due jobs with FOR UPDATE SKIP LOCKED, so several workers never take the same job.
 *  - Each claim has a lease. A job left "processing" by a crash is recovered:
 *    if sending had not started it is retried; if it had, the outcome is unknown and
 *    it waits for a person to resend, so the customer never gets two copies by accident.
 *  - Customer and administrator emails are separate jobs: one failing never blocks the other.
 *  - Jobs live in PostgreSQL, so a restart loses nothing.
 */

export const workerId = `${hostname()}:${process.pid}:${token(4)}`;

const backoffMinutes = (attempt: number) => Math.min(60, 2 ** Math.max(0, attempt - 1)); // 1, 2, 4, 8, 16, 32 min

type Job = {
  id: string;
  category: Category;
  audience: "customer" | "admin";
  recipient: string;
  subject: string;
  payload: Payload;
  attempts: number;
  max_attempts: number;
  order_id: string | null;
  booking_id: string | null;
};

async function setStatus(key: string, value: unknown) {
  await pool.query(
    `insert into system_status (key, value, updated_at) values ($1, $2, now())
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

async function alertFailure(jobId: string, attempts: number, category: string, audience: string, code: string) {
  await pool.query(
    `insert into admin_notifications (type, title, lines, href, dedupe_key, order_id, booking_id)
     select 'email_failed', 'Email not sent', $2::jsonb, '/admin/communication?tab=failed', $3, order_id, booking_id
       from email_notifications where id = $1
     on conflict (dedupe_key) do nothing`,
    [jobId, JSON.stringify([`${audience === "admin" ? "Admin" : "Customer"} email: ${category}`, `Error ${code}`]), `email-failed:${jobId}:${attempts}`],
  );
}

/** Jobs whose worker stopped mid-way (crash, restart, lost database connection). */
export async function recoverExpiredLeases() {
  const notStarted = await q<{ id: string }>(
    pool,
    `update email_notifications set status = 'retrying', locked_by = null, lease_until = null, updated_at = now(), next_attempt_at = now()
      where status = 'processing' and lease_until < now() and send_started_at is null returning id`,
  );
  for (const r of notStarted) await pool.query(`insert into email_delivery_events (notification_id, event, detail) values ($1,'retry_scheduled','Worker stopped before sending; retrying')`, [r.id]);

  const started = await q<{ id: string; attempts: number; category: string; audience: string }>(
    pool,
    `update email_notifications set status = 'failed', last_error_code = 'OUTCOME_UNKNOWN', locked_by = null, lease_until = null, updated_at = now()
      where status = 'processing' and lease_until < now() and send_started_at is not null returning id, attempts, category, audience`,
  );
  for (const r of started) {
    await pool.query(`insert into email_delivery_events (notification_id, event, detail) values ($1,'outcome_unknown','Worker stopped while sending. It may or may not have been sent, so it is not retried automatically.')`, [r.id]);
    await alertFailure(r.id, r.attempts, r.category, r.audience, "OUTCOME_UNKNOWN");
  }
}

async function claim(limit: number): Promise<Job[]> {
  return q<Job>(
    pool,
    `update email_notifications e set status = 'processing', locked_by = $1, lease_until = now() + make_interval(secs => $2), send_started_at = null, updated_at = now()
      where e.id in (
        select id from email_notifications
         where status in ('queued','retrying') and next_attempt_at <= now()
         order by (category = 'tracking_code') desc, next_attempt_at
         for update skip locked limit $3)
      returning e.id, e.category, e.audience, e.recipient, e.subject, e.payload, e.attempts, e.max_attempts, e.order_id, e.booking_id`,
    [workerId, config.worker.leaseSeconds, limit],
  );
}

async function processJob(job: Job) {
  // Suppressed addresses (hard bounce or complaint) are never sent to again.
  const suppressed = await one(pool, `select 1 from email_suppressions where email = lower($1)`, [job.recipient]);
  if (suppressed) {
    await pool.query(`update email_notifications set status = 'suppressed', locked_by = null, lease_until = null, updated_at = now() where id = $1`, [job.id]);
    await pool.query(`insert into email_delivery_events (notification_id, event, detail) values ($1,'suppressed','Address is on the suppression list (earlier bounce or complaint)')`, [job.id]);
    return;
  }

  let message: { subject: string; html: string; text: string };
  try {
    if (!isPlainAddress(job.recipient)) throw new SendError("NO_RECIPIENT");
    message = render(job.category, job.payload);
  } catch (e) {
    const code = e instanceof SendError ? e.code : "TEMPLATE_ERROR";
    await pool.query(`update email_notifications set status = 'failed', last_error_code = $2, locked_by = null, lease_until = null, updated_at = now() where id = $1`, [job.id, code]);
    await pool.query(`insert into email_delivery_events (notification_id, event, smtp_code) values ($1,'failed',$2)`, [job.id, code]);
    await alertFailure(job.id, job.attempts, job.category, job.audience, code);
    return;
  }

  // Mark the moment sending starts: a crash after this point means "outcome unknown".
  const attempt = job.attempts + 1;
  await pool.query(`update email_notifications set send_started_at = now(), attempts = $2, updated_at = now() where id = $1 and locked_by = $3`, [job.id, attempt, workerId]);
  await pool.query(`insert into email_delivery_events (notification_id, event, detail) values ($1,'attempt',$2)`, [job.id, `Attempt ${attempt}`]);

  try {
    const r = await sendMail({ id: job.id, to: job.recipient, subject: message.subject, html: message.html, text: message.text });
    await pool.query(
      `update email_notifications set status = 'accepted', provider_message_id = $2, accepted_at = now(), last_error_code = null, locked_by = null, lease_until = null, updated_at = now() where id = $1`,
      [job.id, r.providerId ?? r.messageId],
    );
    await pool.query(`insert into email_delivery_events (notification_id, event, detail) values ($1,'accepted',$2)`, [job.id, config.mail.transport === "smtp" ? "Accepted by Amazon SES" : "Written to the local development outbox (not sent)"]);
    await setStatus("email.last_accepted", { at: new Date().toISOString(), transport: config.mail.transport });
  } catch (e) {
    const err = e as SendError;
    const code = [err.code, err.responseCode].filter(Boolean).join(" ") || "ESEND";
    const outcome = classify(err);
    if (outcome === "retry" && attempt < job.max_attempts) {
      const mins = backoffMinutes(attempt);
      await pool.query(
        `update email_notifications set status = 'retrying', last_error_code = $2, next_attempt_at = now() + make_interval(mins => $3), send_started_at = null, locked_by = null, lease_until = null, updated_at = now() where id = $1`,
        [job.id, code, mins],
      );
      await pool.query(`insert into email_delivery_events (notification_id, event, smtp_code, detail) values ($1,'retry_scheduled',$2,$3)`, [job.id, code, `Next try in ${mins} min`]);
    } else {
      const finalCode = outcome === "uncertain" ? `OUTCOME_UNKNOWN ${code}` : code;
      await pool.query(`update email_notifications set status = 'failed', last_error_code = $2, locked_by = null, lease_until = null, updated_at = now() where id = $1`, [job.id, finalCode]);
      await pool.query(`insert into email_delivery_events (notification_id, event, smtp_code, detail) values ($1,$2,$3,$4)`, [
        job.id,
        outcome === "uncertain" ? "outcome_unknown" : "failed",
        code,
        outcome === "uncertain" ? "Connection broke while sending. It may have been sent, so it is not retried automatically." : outcome === "permanent" ? "Refused by the mail server" : `Gave up after ${attempt} attempts`,
      ]);
      await alertFailure(job.id, attempt, job.category, job.audience, finalCode);
    }
    console.error(`[worker] Email ${job.id} ${job.category}: ${code} (${outcome})`);
  }
}

/** Queues reminders for installations happening tomorrow (once per booking and date). */
export async function queueReminders() {
  const tomorrow = addDays(nairobiToday(), 1);
  const due = await q<{ id: string; confirmed_date: string }>(
    pool,
    `select id, confirmed_date from bookings where confirmed_date = $1 and status in ('confirmed','technician_assigned','rescheduled')`,
    [tomorrow],
  );
  for (const b of due) await tx((c) => queueBookingCustomerEmail(c, b.id, "installation_reminder", b.confirmed_date));
}

async function cleanup() {
  await pool.query(`delete from tracking_sessions where expires_at < now() - interval '1 day'`);
  await pool.query(`delete from tracking_challenges where created_at < now() - interval '7 days'`);
  await pool.query(`delete from staff_sessions where expires_at < now() - interval '7 days'`);
  await pool.query(`delete from rate_limits where window_start < now() - interval '1 day'`);
}

export async function checkSmtp() {
  const r = await verifyConnection();
  if (r.ok) await setStatus("email.last_smtp_ok", { at: new Date().toISOString(), transport: config.mail.transport });
  else await setStatus("email.last_smtp_error", { at: new Date().toISOString(), code: r.code, transport: config.mail.transport });
  return r;
}

/** One pass: recover, send what is due. Returns how many jobs it handled. */
export async function runOnce(limit = config.worker.batch) {
  await recoverExpiredLeases();
  const jobs = await claim(limit);
  for (const j of jobs) await processJob(j);
  return jobs.length;
}

export function startWorker() {
  let stopped = false;
  let timer: NodeJS.Timeout | undefined;
  let lastReminder = 0;
  let lastSmtp = 0;
  let lastCleanup = 0;
  const startedAt = new Date().toISOString();

  const loop = async () => {
    if (stopped) return;
    try {
      const now = Date.now();
      if (now - lastSmtp > 15 * 60_000) { lastSmtp = now; await checkSmtp(); }
      if (now - lastReminder > 10 * 60_000) { lastReminder = now; await queueReminders(); }
      if (now - lastCleanup > 60 * 60_000) { lastCleanup = now; await cleanup(); }
      let n = 0;
      do n = await runOnce(); while (n > 0 && !stopped);
      await setStatus(`worker:${workerId}`, { startedAt, lastTickAt: new Date().toISOString(), transport: config.mail.transport });
    } catch (e) {
      console.error(`[worker] Loop error: ${(e as { code?: string }).code ?? (e as Error).message}`);
    }
    if (!stopped) timer = setTimeout(loop, config.worker.pollMs);
  };

  // Wake up straight away when a new job is queued, instead of waiting for the next poll.
  // If the database restarts, this connection is lost: reconnect later instead of crashing
  // (the regular poll keeps sending email in the meantime).
  let listener: import("pg").PoolClient | undefined;
  let relisten: ReturnType<typeof setTimeout> | undefined;
  const listen = () => {
    pool.connect().then(async (c) => {
      c.on("error", () => {
        if (listener === c) listener = undefined;
        c.release(true);
        if (!stopped) relisten = setTimeout(listen, 5000);
      });
      listener = c;
      c.on("notification", (n) => {
        if (n.channel === "admin_events" && n.payload?.includes("email_notifications") && !stopped) {
          clearTimeout(timer);
          timer = setTimeout(loop, 200);
        }
      });
      await c.query("listen admin_events");
    }).catch(() => {
      if (!stopped) relisten = setTimeout(listen, 5000);
    });
  };
  listen();

  console.log(`[worker] Email worker started (${config.mail.transport})`);
  void loop();
  return async () => {
    stopped = true;
    clearTimeout(timer);
    clearTimeout(relisten);
    if (listener) {
      await listener.query("unlisten *").catch(() => {});
      listener.release();
    }
  };
}

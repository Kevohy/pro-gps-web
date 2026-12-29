import { createVerify } from "node:crypto";
import { config } from "../config.ts";
import { one, pool } from "../db.ts";
import { HttpError } from "../util.ts";

/*
 * Delivery evidence from Amazon SES.
 * SES publishes Delivery, Bounce and Complaint events to an SNS topic, and SNS posts
 * them here. Every message is checked: the topic must be ours, the signature must be
 * valid with Amazon's certificate, and the message must be recent. Only then does an
 * email become "Delivered", "Bounced" or "Complaint".
 */

const CERT_HOST = /^sns\.[a-z0-9-]+\.amazonaws\.com(\.cn)?$/;
const certs = new Map<string, string>();

function safeAwsUrl(u: string, pathEnding?: string) {
  const url = new URL(u);
  if (url.protocol !== "https:" || !CERT_HOST.test(url.hostname)) throw new HttpError(400, "bad_sns", "Untrusted SNS URL");
  if (pathEnding && !url.pathname.endsWith(pathEnding)) throw new HttpError(400, "bad_sns", "Untrusted SNS URL");
  return url;
}

async function cert(u: string) {
  const url = safeAwsUrl(u, ".pem");
  const hit = certs.get(url.href);
  if (hit) return hit;
  const r = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
  if (!r.ok) throw new HttpError(400, "bad_sns", "Could not fetch the signing certificate");
  const pem = await r.text();
  if (!pem.includes("BEGIN CERTIFICATE")) throw new HttpError(400, "bad_sns", "Bad certificate");
  certs.set(url.href, pem);
  return pem;
}

type Sns = Record<string, string | undefined>;

export async function verifySns(m: Sns) {
  const fields = m.Type === "Notification"
    ? ["Message", "MessageId", "Subject", "Timestamp", "TopicArn", "Type"]
    : ["Message", "MessageId", "SubscribeURL", "Timestamp", "Token", "TopicArn", "Type"];
  const canonical = fields.filter((f) => m[f] !== undefined).map((f) => `${f}\n${m[f]}\n`).join("");
  const v = createVerify(m.SignatureVersion === "2" ? "RSA-SHA256" : "RSA-SHA1");
  v.update(canonical, "utf8");
  if (!m.Signature || !m.SigningCertURL || !v.verify(await cert(m.SigningCertURL), m.Signature, "base64")) throw new HttpError(403, "bad_signature", "Invalid signature");
  const age = Date.now() - Date.parse(m.Timestamp ?? "");
  if (!(age < 3600_000 && age > -300_000)) throw new HttpError(400, "stale", "Message too old");
}

export async function handleSnsPost(raw: string) {
  if (!config.ses.snsTopicArn) throw new HttpError(404, "not_found", "Not found");
  let m: Sns;
  try {
    m = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "bad_json", "Bad request");
  }
  if (m.TopicArn !== config.ses.snsTopicArn) throw new HttpError(403, "wrong_topic", "Unknown topic");
  await verifySns(m);

  if (m.Type === "SubscriptionConfirmation") {
    const url = safeAwsUrl(m.SubscribeURL ?? "");
    const r = await fetch(url, { signal: AbortSignal.timeout(10_000), redirect: "error" });
    console.log(`[ses] SNS subscription confirmation: ${r.status}`);
    return;
  }
  if (m.Type !== "Notification") return;

  let ev: Record<string, any>;
  try {
    ev = JSON.parse(m.Message ?? "{}");
  } catch {
    return;
  }
  await applySesEvent(ev);
}

/** Applies one SES event to the matching email job (matched by the SES message id). */
export async function applySesEvent(ev: Record<string, any>) {
  const type = String(ev.eventType ?? ev.notificationType ?? "");
  const sesId = ev.mail?.messageId as string | undefined;
  if (!sesId) return;
  const job = await one<{ id: string; status: string }>(pool, `select id, status from email_notifications where provider_message_id = $1`, [sesId]);
  await pool.query(
    `insert into system_status (key, value, updated_at) values ('ses.last_event', $1, now()) on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [JSON.stringify({ at: new Date().toISOString(), type })],
  );
  if (!job) return;

  const event = async (e: string, detail: string, code?: string) =>
    pool.query(`insert into email_delivery_events (notification_id, event, detail, smtp_code) values ($1,$2,$3,$4)`, [job.id, e, detail.slice(0, 300), code ?? null]);
  const suppress = async (reason: "bounce" | "complaint", list: { emailAddress?: string }[] = []) => {
    for (const r of list)
      if (r.emailAddress)
        await pool.query(`insert into email_suppressions (email, reason, source_notification) values (lower($1),$2,$3) on conflict (email) do nothing`, [r.emailAddress, reason, job.id]);
  };

  switch (type) {
    case "Delivery":
      await pool.query(`update email_notifications set status = 'delivered', delivered_at = coalesce($2::timestamptz, now()), updated_at = now() where id = $1 and status in ('accepted','delivered')`, [job.id, ev.delivery?.timestamp ?? null]);
      await event("delivery", `Delivered to the recipient's mail server${ev.delivery?.smtpResponse ? ` (${String(ev.delivery.smtpResponse).slice(0, 60)})` : ""}`);
      break;
    case "Bounce": {
      const permanent = ev.bounce?.bounceType === "Permanent";
      if (permanent) {
        await pool.query(`update email_notifications set status = 'bounced', last_error_code = $2, updated_at = now() where id = $1`, [job.id, `BOUNCE ${ev.bounce?.bounceSubType ?? ""}`.trim()]);
        await suppress("bounce", ev.bounce?.bouncedRecipients);
      }
      await event(permanent ? "bounce" : "bounce_transient", `${ev.bounce?.bounceType ?? ""} ${ev.bounce?.bounceSubType ?? ""}`.trim());
      break;
    }
    case "Complaint":
      await pool.query(`update email_notifications set status = 'complaint', updated_at = now() where id = $1`, [job.id]);
      await suppress("complaint", ev.complaint?.complainedRecipients);
      await event("complaint", "Recipient marked the email as spam");
      break;
    case "Reject":
      await pool.query(`update email_notifications set status = 'failed', last_error_code = 'SES_REJECT', updated_at = now() where id = $1`, [job.id]);
      await event("failed", "Rejected by SES", "SES_REJECT");
      break;
    case "DeliveryDelay":
      await event("delivery_delay", String(ev.deliveryDelay?.delayType ?? "Delayed"));
      break;
  }
}

// Test 4: email failures never lose orders. Test 6: recovery after a restart.
// Also: retries, the "may have been sent" case, suppression, resend and dedupe.
import "./setup.ts";
import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";
import { recoverExpiredLeases, runOnce } from "../src/email/worker.ts";
import { closeEvents } from "../src/events.ts";
import { Client, emailJobs, mails, orderBody, orderId, pool, resetDb, setMailFailure, staffClient } from "./helpers.ts";

before(resetDb);
beforeEach(() => setMailFailure(null));
after(async () => { setMailFailure(null); await closeEvents(); await pool.end(); });

let n = 0;
const place = async () => {
  n++;
  const r = await new Client().post("/v1/orders", orderBody({ customer: { name: `Mail Test ${n}`, phone: `07130000${String(n).padStart(2, "0")}`, email: `mail${n}@example.com` } }));
  assert.equal(r.status, 201, r.text);
  return { ref: r.json.reference as string, id: await orderId(r.json.reference) };
};
const dueNow = (id: string) => pool.query("update email_notifications set next_attempt_at = now() where order_id = $1 and status = 'retrying'", [id]);

describe("when email is down (test 4)", () => {
  test("the order is still saved and confirmed; emails wait and retry", async () => {
    setMailFailure("down");
    const o = await place();
    await runOnce();
    const jobs = await emailJobs("order_id = $1", [o.id]);
    assert.equal(jobs.length, 2);
    for (const j of jobs) {
      assert.equal(j.status, "retrying");
      assert.equal(j.attempts, 1);
      assert.match(j.last_error_code ?? "", /ECONNECTION/);
    }
    const next = (await pool.query("select min(next_attempt_at - now()) d from email_notifications where order_id = $1", [o.id])).rows[0].d;
    assert.ok(next.minutes >= 0 || next.seconds > 0, "next try is in the future (backoff)");

    // Email comes back: the waiting emails go out, once each.
    setMailFailure(null);
    await dueNow(o.id);
    await runOnce();
    assert.deepEqual((await emailJobs("order_id = $1", [o.id])).map((j) => j.status), ["accepted", "accepted"]);
    assert.equal(mails().filter((m) => m.subject.includes(o.ref)).length, 2);
  });

  test("after the last attempt the email is marked failed and staff are alerted", async () => {
    setMailFailure("down");
    const o = await place();
    await pool.query("update email_notifications set attempts = max_attempts - 1 where order_id = $1", [o.id]);
    await runOnce();
    const jobs = await emailJobs("order_id = $1", [o.id]);
    assert.ok(jobs.every((j) => j.status === "failed"), jobs.map((j) => j.status).join(","));
    const alerts = (await pool.query("select count(*)::int n from admin_notifications where type = 'email_failed'")).rows[0].n;
    assert.ok(alerts >= 1);
  });

  test("if the connection breaks while sending, it is not retried automatically (no duplicate email)", async () => {
    setMailFailure("uncertain");
    const o = await place();
    await runOnce();
    const jobs = await emailJobs("order_id = $1", [o.id]);
    for (const j of jobs) {
      assert.equal(j.status, "failed");
      assert.match(j.last_error_code ?? "", /^OUTCOME_UNKNOWN/);
    }
    setMailFailure(null);
    await runOnce();
    assert.ok((await emailJobs("order_id = $1", [o.id])).every((j) => j.status === "failed"), "stays failed until staff decide");
  });

  test("staff can resend a failed email; it is a new job with its own history", async () => {
    const failed = (await emailJobs("status = 'failed' and audience = 'customer'"))[0]!;
    const owner = await staffClient("owner");
    const r = await owner.post(`/v1/admin/emails/${failed.id}/resend`, {});
    assert.equal(r.status, 200, r.text);
    await runOnce();
    const again = await emailJobs("recipient = $1 and category = $2", [failed.recipient, failed.category]);
    assert.ok(again.some((j) => j.status === "accepted"));
    // Technicians cannot resend emails.
    const tech = await staffClient("tech1");
    assert.equal((await tech.post(`/v1/admin/emails/${failed.id}/resend`, {})).status, 403);
  });
});

describe("restart recovery (test 6)", () => {
  test("a job whose worker stopped before sending is retried", async () => {
    setMailFailure("down");
    const o = await place();
    setMailFailure(null);
    await pool.query(
      "update email_notifications set status = 'processing', locked_by = 'gone-worker', lease_until = now() - interval '1 minute', send_started_at = null where order_id = $1",
      [o.id],
    );
    await recoverExpiredLeases();
    assert.ok((await emailJobs("order_id = $1", [o.id])).every((j) => j.status === "retrying"));
    await runOnce();
    assert.ok((await emailJobs("order_id = $1", [o.id])).every((j) => j.status === "accepted"));
  });

  test("a job whose worker stopped while sending is marked 'outcome unknown', not resent", async () => {
    setMailFailure("down");
    const o = await place();
    setMailFailure(null);
    await pool.query(
      "update email_notifications set status = 'processing', locked_by = 'gone-worker', lease_until = now() - interval '1 minute', send_started_at = now() - interval '2 minutes', attempts = 1 where order_id = $1",
      [o.id],
    );
    await recoverExpiredLeases();
    const jobs = await emailJobs("order_id = $1", [o.id]);
    assert.ok(jobs.every((j) => j.status === "failed" && j.last_error_code === "OUTCOME_UNKNOWN"), JSON.stringify(jobs));
  });

  test("two workers never send the same email twice", async () => {
    setMailFailure("down");
    const o = await place();
    setMailFailure(null);
    await dueNow(o.id);
    const before = mails().length;
    await Promise.all([runOnce(), runOnce(), runOnce()]);
    assert.equal(mails().length - before, 2, "each of the two emails written once");
  });
});

describe("other safeguards", () => {
  test("suppressed addresses (bounced or complained) are never emailed again", async () => {
    await pool.query("insert into email_suppressions (email, reason) values ('blocked@example.com', 'bounce')");
    const r = await new Client().post("/v1/orders", orderBody({ customer: { name: "Blocked", phone: "0713999999", email: "blocked@example.com" } }));
    await runOnce();
    const jobs = await emailJobs("order_id = $1 and audience = 'customer'", [await orderId(r.json.reference)]);
    assert.equal(jobs[0]!.status, "suppressed");
    assert.equal(mails().filter((m) => m.to === "blocked@example.com").length, 0);
  });

  test("the same email cannot be queued twice (dedupe key)", async () => {
    const j = (await pool.query("select dedupe_key from email_notifications limit 1")).rows[0];
    await assert.rejects(
      pool.query("insert into email_notifications (dedupe_key, category, audience, recipient, subject, payload) values ($1,'order_received','customer','x@example.com','x','{}')", [j.dedupe_key]),
      /duplicate key/,
    );
  });

  test("there is no endpoint that sends an email to an address of the caller's choosing", async () => {
    const owner = await staffClient("owner");
    for (const path of ["/v1/admin/emails/send", "/v1/admin/email", "/v1/emails", "/v1/admin/email-health/send-test"]) {
      const r = await owner.post(path, { to: "anyone@example.com", subject: "Hi", html: "x" });
      assert.equal(r.status, 404, path);
    }
    const resend = (await emailJobs("status = 'accepted'"))[0]!;
    const r = await owner.post(`/v1/admin/emails/${resend.id}/resend`, { to: "attacker@example.com" });
    assert.notEqual(r.status, 200, "extra fields are refused");
  });

  test("templates exist for every required customer and admin email", async () => {
    const owner = await staffClient("owner");
    const r = await owner.get("/v1/admin/email-templates");
    const ids = (r.json.templates as { id: string }[]).map((t) => t.id);
    for (const id of [
      "order_received", "booking_received", "order_confirmed", "payment_received", "order_dispatched", "order_delivered",
      "booking_confirmed", "booking_rescheduled", "technician_assigned", "installation_reminder", "installation_completed",
      "order_cancelled", "booking_cancelled", "refund_processed", "admin_new_order", "admin_new_booking",
    ]) assert.ok(ids.includes(id), `missing template ${id}`);
    const p = await owner.get("/v1/admin/email-templates/order_received");
    assert.ok(p.json.html.length > 200 && p.json.text.length > 50, "HTML and plain-text versions");
  });
});

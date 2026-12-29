// Test 7: customer privacy, staff sign-in and permissions, append-only records,
// and payments that need evidence.
import "./setup.ts";
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { closeEvents } from "../src/events.ts";
import { Client, LEGACY_STAFF, mails, orderBody, orderId, pool, resetDb, STAFF, STAFF_PASSWORD, staffClient, trackingCode } from "./helpers.ts";
import { sha256 } from "../src/util.ts";

before(resetDb);
after(async () => { await closeEvents(); await pool.end(); });

const PRIVATE_NOTE = "PRIVATE-STAFF-NOTE-7731";

describe("customer privacy", () => {
  let ref = "";
  let id = "";
  before(async () => {
    const r = await new Client().post("/v1/orders", orderBody({ customer: { name: "Private Person", phone: "0714000001", email: "private@example.com" } }));
    ref = r.json.reference;
    id = await orderId(ref);
    const owner = await staffClient("owner");
    const note = await owner.post(`/v1/admin/orders/${id}/actions`, { action: "add_note", payload: { note: PRIVATE_NOTE } });
    assert.equal(note.status, 200, note.text);
  });

  test("a reference alone shows nothing", async () => {
    const c = new Client();
    for (const path of [`/v1/orders/${ref}`, "/v1/track/order"]) {
      const r = await c.get(path);
      assert.ok(r.status === 404 || r.status === 401, `${path} ${r.status}`);
      assert.doesNotMatch(r.text, /Private Person|private@example|0714000001/);
    }
  });

  test("a wrong email gets the same answer, but no code is sent", async () => {
    const before = mails().length;
    const c = new Client();
    const right = await new Client().post("/v1/track/order/code", { reference: ref, email: "private@example.com" });
    const wrong = await c.post("/v1/track/order/code", { reference: ref, email: "someone-else@example.com" });
    assert.equal(wrong.status, right.status);
    assert.deepEqual(Object.keys(wrong.json).sort(), Object.keys(right.json).sort());
    assert.equal(mails().length - before, 1, "only the real owner got a code");
    // No code can open a decoy challenge.
    const v = await c.post("/v1/track/order/verify", { challengeId: wrong.json.challengeId, code: "123456" });
    assert.equal(v.status, 400);
  });

  test("the emailed code opens the order, without private staff details", async () => {
    await pool.query("delete from tracking_challenges"); // reset the resend cooldown
    const c = new Client();
    const ask = await c.post("/v1/track/order/code", { reference: ref, email: "PRIVATE@example.com" });
    assert.equal(ask.status, 200, ask.text);
    assert.ok(!ask.json.sentTo.includes("private@"), "address is masked");
    const code = trackingCode("private@example.com");
    assert.ok(code);
    const v = await c.post("/v1/track/order/verify", { challengeId: ask.json.challengeId, code });
    assert.equal(v.status, 200, v.text);
    const r = await c.get("/v1/track/order");
    assert.equal(r.status, 200);
    assert.equal(r.json.order.reference, ref);
    assert.ok(!r.text.includes(PRIVATE_NOTE), "private note is not shown");
    assert.ok(!r.text.includes("@test.protrack.test"), "staff emails are not shown");
    assert.ok(!/password|token_hash|code_hash|ip_hash/i.test(r.text));
    // The code works once.
    assert.equal((await new Client().post("/v1/track/order/verify", { challengeId: ask.json.challengeId, code })).status, 400);
    // Signing out ends access.
    await c.post("/v1/track/order/logout", {});
    assert.notEqual((await c.get("/v1/track/order")).status, 200);
  });

  test("a code is locked after 5 wrong tries", async () => {
    await pool.query("delete from tracking_challenges"); // reset the resend cooldown
    const c = new Client();
    const ask = await c.post("/v1/track/order/code", { reference: ref, email: "private@example.com" });
    const code = trackingCode("private@example.com")!;
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) assert.equal((await c.post("/v1/track/order/verify", { challengeId: ask.json.challengeId, code: wrong })).status, 400);
    assert.equal((await c.post("/v1/track/order/verify", { challengeId: ask.json.challengeId, code })).status, 400, "right code no longer works");
  });

  test("asking for codes again too soon is refused", async () => {
    const c = new Client();
    const r = await c.post("/v1/track/order/code", { reference: ref, email: "private@example.com" });
    assert.equal(r.status, 429);
  });

  test("an order session cannot open a booking", async () => {
    await pool.query("delete from tracking_challenges");
    const c = new Client();
    const ask = await c.post("/v1/track/order/code", { reference: ref, email: "private@example.com" });
    await c.post("/v1/track/order/verify", { challengeId: ask.json.challengeId, code: trackingCode("private@example.com") });
    assert.notEqual((await c.get("/v1/track/booking")).status, 200);
  });
});

describe("staff sign-in and permissions", () => {
  test("every admin route needs a staff session", async () => {
    const c = new Client();
    for (const path of ["/v1/admin/snapshot", "/v1/admin/emails", "/v1/admin/email-health", "/v1/admin/me", "/v1/admin/email-templates"]) {
      assert.equal((await c.get(path)).status, 401, path);
    }
    const id = (await pool.query("select id from orders limit 1")).rows[0].id;
    assert.equal((await c.post(`/v1/admin/orders/${id}/actions`, { action: "cancel", payload: { reason: "test" } })).status, 401);
  });

  test("an account locks after 5 wrong passwords", async () => {
    const c = new Client();
    for (let i = 0; i < 5; i++) assert.equal((await c.post("/v1/admin/login", { email: STAFF.owner.email, password: "wrong-password-123" })).status, 401);
    const r = await new Client().post("/v1/admin/login", { email: STAFF.owner.email, password: STAFF_PASSWORD });
    assert.equal(r.status, 429, "locked even with the right password");
    assert.doesNotMatch(r.text, new RegExp(STAFF_PASSWORD));
    await pool.query("update staff_users set failed_logins = 0, locked_until = null");
  });

  test("signing out ends the session", async () => {
    const c = await staffClient("owner");
    assert.equal((await c.get("/v1/admin/me")).status, 200);
    await c.post("/v1/admin/logout", {});
    assert.equal((await c.get("/v1/admin/me")).status, 401);
  });

  test("older staff accounts (other roles) cannot sign in, even with the right password", async () => {
    for (const s of Object.values(LEGACY_STAFF)) {
      const r = await new Client().post("/v1/admin/login", { email: s.email, password: STAFF_PASSWORD });
      assert.equal(r.status, 401, s.email);
      assert.equal(r.json.error, "bad_login", "same answer as a wrong password");
    }
    // An old session left in the database does not work either.
    const sales = (await pool.query("select id from staff_users where email = $1", [LEGACY_STAFF.sales.email])).rows[0].id;
    await pool.query("insert into staff_sessions (token_hash, staff_id, expires_at) values ($1, $2, now() + interval '1 hour')", [sha256("legacy-session-token"), sales]);
    const c = new Client();
    c.cookies.set("pt_admin", "legacy-session-token");
    assert.equal((await c.get("/v1/admin/snapshot")).status, 401);
    // The records themselves are kept.
    assert.equal((await pool.query("select count(*)::int as n from staff_users where role <> 'super_admin'")).rows[0].n, Object.keys(LEGACY_STAFF).length);
  });
});

describe("payments need evidence", () => {
  test("a payment without a reference is refused; a duplicate reference is refused", async () => {
    const id = (await pool.query("select id from orders limit 1")).rows[0].id;
    const finance = await staffClient("owner");
    assert.equal((await finance.post(`/v1/admin/orders/${id}/actions`, { action: "record_payment", payload: { amount: 1000 } })).status, 400);
    assert.equal((await finance.post(`/v1/admin/orders/${id}/actions`, { action: "record_payment", payload: { amount: 10_000_000, reference: "QBIG000001" } })).status, 400, "more than owed");
    assert.equal((await finance.post(`/v1/admin/orders/${id}/actions`, { action: "record_payment", payload: { amount: 1000, reference: "QAB12CD34E" } })).status, 200);
    const dup = await finance.post(`/v1/admin/orders/${id}/actions`, { action: "record_payment", payload: { amount: 1000, reference: "QAB12CD34E" } });
    assert.equal(dup.status, 409);
    const o = (await pool.query("select payment_status, amount_paid from orders where id = $1", [id])).rows[0];
    assert.equal(o.payment_status, "partially_paid");
    assert.equal(o.amount_paid, 1000);
  });
});

describe("history is append-only", () => {
  for (const table of ["order_status_history", "payments", "activity_log", "internal_notes", "email_delivery_events"]) {
    test(`${table} rows cannot be changed or deleted`, async () => {
      const row = (await pool.query(`select id from ${table} limit 1`)).rows[0];
      assert.ok(row, `${table} has a row to test`);
      await assert.rejects(pool.query(`delete from ${table} where id = $1`, [row.id]));
      await assert.rejects(pool.query(`update ${table} set id = id where id = $1`, [row.id]));
    });
  }
});

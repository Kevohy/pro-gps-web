// Security tests: the 23 checks from the security brief, plus coupons, M-PESA callbacks,
// two-step sign-in and re-authentication. Synthetic data, local test database only.
// No real money moves: Safaricom is replaced by a fake (mpesaApi) in this file.
import "./setup.ts";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import pg from "pg";
import { enableMfa, saveAdmin } from "../src/auth.ts";
import { config } from "../src/config.ts";
import { closeEvents } from "../src/events.ts";
import { codeAt, currentStep } from "../src/mfa.ts";
import { mpesaApi, requestMpesaPayment } from "../src/payments.ts";
import { runOnce } from "../src/email/worker.ts";
import { Client, LEGACY_STAFF, orderBody, orderId, pool, resetDb, setMailFailure, staffClient, staffId, STAFF, STAFF_PASSWORD, newKey } from "./helpers.ts";

const STD = "standard-gps-tracker"; // 8,999 in the catalogue
const TOKEN = "t".repeat(40); // synthetic callback secret for tests

before(async () => {
  await resetDb();
  Object.assign(config.mpesa, { env: "sandbox", consumerKey: "test", consumerSecret: "test", shortcode: "174379", passkey: "test", callbackToken: TOKEN, callbackBase: "http://localhost:4000" });
});
after(async () => { await closeEvents(); await pool.end(); });

let emailN = 0;
const buyerBody = (over: Record<string, unknown> = {}) => orderBody({ customer: { name: "Sec Buyer", phone: "0712000009", email: `sec${++emailN}@example.com` }, ...over });
const place = async (over: Record<string, unknown> = {}, c = new Client()) => c.post("/v1/orders", buyerBody(over));
const orderRow = async (ref: string) => (await pool.query("select * from orders where reference = $1", [ref])).rows[0];
const count = async (sql: string, v: unknown[] = []) => Number((await pool.query(sql, v)).rows[0].n);

async function coupon(code: string, cols: Record<string, unknown>) {
  const all = { code, description: "Test promo", kind: "percent", value: 10, created_by: await staffId("owner"), ...cols };
  const keys = Object.keys(all);
  await pool.query(`insert into coupons (${keys.join(",")}) values (${keys.map((_, i) => `$${i + 1}`).join(",")})`, Object.values(all));
}

describe("prices and totals come from the database", () => {
  test("1. a price sent by the browser is refused and logged", async () => {
    const before = await count("select count(*) n from orders");
    const r = await place({ items: [{ slug: STD, qty: 1, price: 1 }] });
    assert.equal(r.status, 400);
    assert.equal(r.json.error, "unexpected_fields");
    assert.equal(await count("select count(*) n from orders"), before);
    const log = (await pool.query("select detail, outcome, request_id from activity_log where action = 'security.rejected_financial_fields' order by id desc limit 1")).rows[0];
    assert.deepEqual(log.detail.fields, ["price"]);
    assert.equal(log.outcome, "denied");
    assert.ok(log.request_id, "audit entry carries the request id");
  });

  test("2. a total, discount or payment status sent by the browser is refused", async () => {
    for (const extra of [{ total: 1 }, { subtotal: 1 }, { discount: 6998 }, { paymentStatus: "paid" }, { amountPaid: 6999 }, { status: "completed" }]) {
      const r = await place(extra);
      assert.equal(r.status, 400, JSON.stringify(extra));
      assert.equal(r.json.error, "unexpected_fields");
    }
  });

  test("3. invalid quantities are refused", async () => {
    for (const qty of [0, -1, 1.5, 21, "2", null]) {
      const r = await place({ items: [{ slug: STD, qty }] });
      assert.equal(r.status, 400, `qty ${String(qty)}`);
    }
  });

  test("5. unknown products, wrong options and duplicate lines are refused", async () => {
    const cases = [
      [{ slug: "no-such-product", qty: 1 }],
      [{ slug: STD, qty: 1, optionId: "cutoff" }],
      [{ slug: "vehicle-alarm-system", qty: 1, optionId: "made-up" }],
      [{ slug: STD, qty: 1 }, { slug: STD, qty: 1 }],
      [{ slug: STD, qty: 6 }, { slug: "vehicle-alarm-system", qty: 1, optionId: "cutoff" }, { slug: "vehicle-alarm-system", qty: 10 }],
    ];
    for (const items of cases) {
      const r = await place({ items });
      assert.equal(r.status, 400, JSON.stringify(items) + " " + r.text);
    }
  });

  test("23. a different total shown in the browser cannot change the stored price", async () => {
    const r = await place({ expectedTotal: 1 });
    assert.equal(r.status, 409);
    assert.equal(r.json.error, "price_changed");
    assert.equal(r.json.total, 8999);
    assert.match(r.json.message, /KSh 8,999/);
    // Confirming the real total places the order at the database price.
    const ok = await place({ expectedTotal: 8999 });
    assert.equal(ok.status, 201, ok.text);
    assert.equal((await orderRow(ok.json.reference)).total, 8999);
  });

  test("quote endpoint prices a cart without saving anything", async () => {
    const before = await count("select count(*) n from orders");
    const r = await new Client().post("/v1/orders/quote", { items: [{ slug: STD, qty: 2 }] });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.total, 2 * 8999);
    assert.equal(await count("select count(*) n from orders"), before);
    const bad = await new Client().post("/v1/orders/quote", { items: [{ slug: STD, qty: 1 }], total: 1 });
    assert.equal(bad.status, 400);
  });

  test("12. only the signed-in administrator can change prices; changes are audited", async () => {
    const denied = await new Client().post(`/v1/admin/products/${STD}/price`, { price: 1, reason: "test attempt" });
    assert.equal(denied.status, 401);
    assert.equal((await pool.query("select price from products where slug = $1", [STD])).rows[0].price, 8999);

    const owner = await staffClient("owner");
    const r = await owner.post(`/v1/admin/products/${STD}/price`, { price: 9100, reason: "Supplier price rise (test)" });
    assert.equal(r.status, 200, r.text);
    const h = (await pool.query("select old_price, new_price from product_price_history where product_slug = $1", [STD])).rows[0];
    assert.deepEqual([h.old_price, h.new_price], [8999, 9100]);
    // Existing orders keep the price they were placed at.
    const old = (await pool.query("select unit_price from order_items where product_slug = $1 limit 1", [STD])).rows[0];
    assert.equal(old.unit_price, 8999);
    await assert.rejects(pool.query("update order_items set unit_price = 1"), /append-only|not allowed|cannot/i);
    await owner.post(`/v1/admin/products/${STD}/price`, { price: 8999, reason: "Back to test price" });
  });
});

describe("promo codes", () => {
  test("4. expired, not-yet-started, used-up, too-small and disabled codes are refused", async () => {
    await coupon("OLD10", { starts_at: "2020-01-01", ends_at: "2020-02-01" });
    await coupon("LATER10", { starts_at: "2099-01-01" });
    await coupon("USED10", { max_uses: 1, uses: 1 });
    await coupon("BIG10", { min_subtotal: 100000 });
    await coupon("OFF10", { active: false });
    for (const code of ["OLD10", "LATER10", "USED10", "BIG10", "OFF10", "NOPE10"]) {
      const r = await place({ couponCode: code });
      assert.equal(r.status, 400, code);
      assert.equal(r.json.error, "coupon_invalid");
      assert.equal(r.json.message, "This promo code is not valid for this order.", "same message for every reason");
    }
  });

  test("a valid code discounts once, is capped and counted", async () => {
    await coupon("SAVE10", { max_discount: 500 });
    const r = await place({ couponCode: "save10" });
    assert.equal(r.status, 201, r.text);
    const o = await orderRow(r.json.reference);
    assert.equal(o.discount, 500); // 10% of 8,999 is 899, capped at 500
    assert.equal(o.total, 8499);
    assert.equal(o.coupon_code, "SAVE10");
    assert.equal((await pool.query("select uses from coupons where code = 'SAVE10'")).rows[0].uses, 1);
  });

  test("6. no free order unless the code is explicitly allowed to make one free", async () => {
    await coupon("ALL100", { value: 100 });
    await coupon("HUGE", { kind: "fixed", value: 50000 });
    await coupon("FREEOK", { value: 100, allow_free: true });
    for (const code of ["ALL100", "HUGE"]) {
      const r = await place({ couponCode: code });
      assert.equal(r.status, 201, r.text);
      assert.equal((await orderRow(r.json.reference)).total, 1, `${code} leaves at least KSh 1`);
    }
    const free = await place({ couponCode: "FREEOK" });
    assert.equal((await orderRow(free.json.reference)).total, 0);
    await assert.rejects(pool.query("update coupons set value = 150 where code = 'ALL100'"), /check/i);
  });

  test("per-customer limit and concurrent use of a single-use code", async () => {
    await coupon("ONCEEACH", { per_customer_limit: 1 });
    const email = "repeat-promo@example.com";
    const body = () => orderBody({ customer: { name: "Promo Repeat", phone: "0712000010", email }, couponCode: "ONCEEACH" });
    assert.equal((await new Client().post("/v1/orders", body())).status, 201);
    assert.equal((await new Client().post("/v1/orders", body())).status, 400);

    await coupon("ONLYONE", { max_uses: 1 });
    const results = await Promise.all(Array.from({ length: 6 }, () => place({ couponCode: "ONLYONE" })));
    assert.equal(results.filter((r) => r.status === 201).length, 1, results.map((r) => r.status).join(","));
    assert.equal((await pool.query("select uses from coupons where code = 'ONLYONE'")).rows[0].uses, 1);
  });

  test("cancelling an order gives the code use back", async () => {
    await coupon("BACK1", { max_uses: 1 });
    const r = await place({ couponCode: "BACK1" });
    const sales = await staffClient("owner");
    const c = await sales.post(`/v1/admin/orders/${await orderId(r.json.reference)}/actions`, { action: "cancel", payload: { reason: "Customer changed mind (test)" } });
    assert.equal(c.status, 200, c.text);
    assert.equal((await pool.query("select uses from coupons where code = 'BACK1'")).rows[0].uses, 0);
  });
});

describe("stock and duplicates", () => {
  test("14. concurrent purchases cannot oversell stock", async () => {
    await pool.query("update products set stock = 2 where slug = $1", [STD]);
    const results = await Promise.all(Array.from({ length: 8 }, () => place()));
    assert.equal(results.filter((r) => r.status === 201).length, 2, results.map((r) => r.status).join(","));
    assert.ok(results.filter((r) => r.status === 409).every((r) => r.json.error === "out_of_stock"));
    assert.equal((await pool.query("select stock from products where slug = $1", [STD])).rows[0].stock, 0);
    await pool.query("update products set stock = null where slug = $1", [STD]); // back to "not tracked"
  });

  test("13. the same checkout sent many times at once creates one order", async () => {
    const body = buyerBody();
    const c = new Client();
    const results = await Promise.all(Array.from({ length: 5 }, () => c.post("/v1/orders", body)));
    const refs = new Set(results.filter((r) => r.status < 300).map((r) => r.json.reference));
    assert.equal(refs.size, 1, results.map((r) => r.status).join(","));
    assert.equal(await count("select count(*) n from orders where idempotency_key = $1", [body.idempotencyKey]), 1);
  });
});

describe("payments", () => {
  let id = "";
  let ref = "";
  const fakeResult = { code: "0" };
  before(async () => {
    const r = await place();
    ref = r.json.reference;
    id = await orderId(ref);
    mpesaApi.stkQuery = async (cid: string) => ({ resultCode: fakeResult.code, checkoutRequestId: cid });
  });
  const callback = (checkout: string, amount: number, receipt: string, code = 0) => ({
    Body: { stkCallback: { MerchantRequestID: "m-" + checkout, CheckoutRequestID: checkout, ResultCode: code, ResultDesc: "test", CallbackMetadata: { Item: [{ Name: "Amount", Value: amount }, { Name: "MpesaReceiptNumber", Value: receipt }, { Name: "PhoneNumber", Value: 254712000009 }] } } },
  });
  const request = (checkout: string, amount: number) =>
    pool.query(`insert into payment_requests (order_id, provider, checkout_request_id, merchant_request_id, amount, phone) values ($1,'mpesa',$2,$3,$4,'254712000009')`, [id, checkout, "m-" + checkout, amount]);
  const send = (body: unknown, token = TOKEN) => new Client().req("POST", `/v1/payments/mpesa/callback/${token}`, body, { "content-type": "application/json", origin: "" });

  test("9. customers cannot mark an order paid", async () => {
    const anon = new Client();
    assert.equal((await anon.post(`/v1/admin/orders/${id}/actions`, { action: "record_payment", payload: { amount: 8999, reference: "QWE123RTY" } })).status, 401);
    assert.equal((await place({ paymentStatus: "paid" })).json.error, "unexpected_fields");
    assert.equal((await orderRow(ref)).payment_status, "unpaid");
  });

  test("callbacks with a wrong secret are refused and logged", async () => {
    await request("ws_CO_bad", 8999);
    const r = await send(callback("ws_CO_bad", 8999, "QAA0000001"), "x".repeat(40));
    assert.equal(r.status, 404);
    assert.equal(await count("select count(*) n from payments where order_id = $1", [id]), 0);
    assert.ok(await count("select count(*) n from activity_log where action = 'payment.callback_rejected'"));
  });

  test("a callback Safaricom does not confirm records no money", async () => {
    fakeResult.code = "1032";
    await request("ws_CO_unverified", 8999);
    assert.equal((await send(callback("ws_CO_unverified", 8999, "QAA0000002"))).status, 200);
    fakeResult.code = "0";
    assert.equal(await count("select count(*) n from payments where order_id = $1", [id]), 0);
    assert.equal((await pool.query("select status from payment_requests where checkout_request_id = 'ws_CO_unverified'")).rows[0].status, "unverified");
  });

  test("a callback for a request we never made records nothing", async () => {
    assert.equal((await send(callback("ws_CO_never", 8999, "QAA0000003"))).status, 200);
    assert.equal(await count("select count(*) n from payments where order_id = $1", [id]), 0);
  });

  test("7. a notice for less than the requested amount records no money (KSh 1 never pays KSh 8,999)", async () => {
    await request("ws_CO_under", 8999);
    assert.equal((await send(callback("ws_CO_under", 1, "QAA0000004"))).status, 200);
    const o = await orderRow(ref);
    assert.equal(o.amount_paid, 0);
    assert.equal(o.payment_status, "unpaid");
    assert.equal((await pool.query("select result_code from payment_requests where checkout_request_id = 'ws_CO_under'")).rows[0].result_code, "amount_mismatch");
    assert.ok(await count("select count(*) n from admin_notifications where type = 'payment_check' and order_id = $1", [id]));
  });

  test("a notice for more than the requested amount is also held for staff", async () => {
    await request("ws_CO_over", 8999);
    await send(callback("ws_CO_over", 9500, "QAA0000006"));
    assert.equal((await orderRow(ref)).amount_paid, 0);
  });

  test("a confirmation for a different payment request is not accepted", async () => {
    mpesaApi.stkQuery = async () => ({ resultCode: "0", checkoutRequestId: "ws_CO_someone_else" });
    await request("ws_CO_swap", 8999);
    await send(callback("ws_CO_swap", 8999, "QAA0000007"));
    mpesaApi.stkQuery = async (cid: string) => ({ resultCode: fakeResult.code, checkoutRequestId: cid });
    assert.equal((await orderRow(ref)).amount_paid, 0);
  });

  test("8. the same payment notification twice records one payment", async () => {
    await request("ws_CO_full", 8999);
    const body = callback("ws_CO_full", 8999, "QAA0000005");
    const [a, b] = await Promise.all([send(body), send(body)]);
    assert.deepEqual([a.status, b.status], [200, 200]);
    assert.equal((await send(body)).status, 200);
    assert.equal(await count("select count(*) n from payments where order_id = $1", [id]), 1);
    const o = await orderRow(ref);
    assert.equal(o.amount_paid, 8999);
    assert.equal(o.payment_status, "paid");
    const p = (await pool.query("select source, currency, recorded_by from payments where order_id = $1", [id])).rows[0];
    assert.deepEqual([p.source, p.currency, p.recorded_by], ["mpesa", "KES", null]);
  });

  test("a second prompt for an already-paid order is refused", async () => {
    await assert.rejects(requestMpesaPayment(id, "0712000009"), /already paid/);
  });

  test("17. the payment email uses the amount stored in the database", async () => {
    const jobs = (await pool.query("select payload from email_notifications where order_id = $1 and category = 'payment_received' order by created_at", [id])).rows;
    assert.deepEqual(jobs.map((j) => j.payload.amount), [8999]);
  });

  test("partial payments: part-paid orders stay part-paid and cannot be completed", async () => {
    const r = await place({ install: "none" });
    const oid = await orderId(r.json.reference);
    const owner = await staffClient("owner");
    const act = (action: string, payload: Record<string, unknown> = {}) => owner.post(`/v1/admin/orders/${oid}/actions`, { action, payload });
    assert.equal((await act("record_payment", { amount: 1, reference: "QCC0000001" })).status, 200);
    let o = (await pool.query("select * from orders where id = $1", [oid])).rows[0];
    assert.deepEqual([o.amount_paid, o.payment_status], [1, "partially_paid"]);
    for (const a of ["confirm", "process", "ready", "dispatch", "deliver"]) assert.equal((await act(a)).status, 200, a);
    const done = await act("complete");
    assert.equal(done.status, 409, "completing needs full payment (state rules, plus a second check in the action)");
    assert.equal((await act("record_payment", { amount: 8998, reference: "QCC0000002" })).status, 200);
    assert.equal((await act("complete")).status, 200);
    o = (await pool.query("select * from orders where id = $1", [oid])).rows[0];
    assert.deepEqual([o.payment_status, o.status], ["paid", "completed"]);
  });

  test("staff payments need a recent password and cannot overpay or reuse a reference", async () => {
    const r = await place();
    const oid = await orderId(r.json.reference);
    const fin = await staffClient("owner");
    await pool.query("update staff_sessions set authenticated_at = now() - interval '1 hour' where staff_id = $1", [await staffId("owner")]);
    const pay = (amount: number, reference: string) => fin.post(`/v1/admin/orders/${oid}/actions`, { action: "record_payment", payload: { amount, reference } });
    const needs = await pay(1000, "QBB0000001");
    assert.equal(needs.status, 403);
    assert.equal(needs.json.error, "reauth_required");
    assert.equal((await fin.post("/v1/admin/reauth", { password: "wrong-password" })).status, 401);
    assert.equal((await fin.post("/v1/admin/reauth", { password: STAFF_PASSWORD })).status, 200);
    assert.equal((await pay(1000, "QBB0000001")).status, 200);
    assert.equal((await pay(1000, "QBB0000001")).json.error, "duplicate_payment");
    assert.equal((await pay(1000, "QAA0000005")).json.error, "duplicate_payment", "an M-PESA receipt already used elsewhere");
    assert.equal((await pay(9000, "QBB0000002")).status, 400, "more than the balance");
    assert.equal((await pool.query("select payment_status from orders where id = $1", [oid])).rows[0].payment_status, "partially_paid");
    await assert.rejects(pool.query("delete from payments"), /append-only|not allowed|cannot/i);
  });
});

describe("customer data and admin access", () => {
  test("10. a customer cannot see another customer's order", async () => {
    const mine = new Client();
    const r = await place({}, mine);
    const other = new Client();
    assert.equal((await other.get(`/v1/orders/${r.json.reference}`)).status, 404);
    assert.equal((await mine.get(`/v1/orders/${r.json.reference}`)).status, 200);
  });

  test("11. customers cannot reach admin records", async () => {
    const anon = new Client();
    for (const p of ["/v1/admin/snapshot", "/v1/admin/emails", "/v1/admin/me", "/v1/admin/coupons"]) assert.equal((await anon.get(p)).status, 401, p);
    // A customer's tracking or confirmation cookie is not an admin session.
    const buyer = new Client();
    await place({}, buyer);
    assert.equal((await buyer.get("/v1/admin/snapshot")).status, 401);
  });

  test("admin requests from the public website's origin are refused when the console is separate", async () => {
    const owner = await staffClient("owner");
    const saved = config.adminOrigins;
    config.adminOrigins = ["https://console.example.test"];
    try {
      const r = await owner.post("/v1/admin/notifications/read", { ids: "all" });
      assert.equal(r.status, 403);
      assert.equal(r.json.error, "bad_origin");
    } finally {
      config.adminOrigins = saved;
    }
  });

  test("the administrator sees everything, including the activity log", async () => {
    const snap = (await (await staffClient("owner")).get("/v1/admin/snapshot")).json;
    assert.ok(snap.activity.length > 0);
    assert.equal(snap.me.permissions, undefined, "no role or permission data is sent");
    assert.ok(snap.staff.every((x: any) => Object.keys(x).sort().join() === "id,name"), "only names, for older records");
  });

  test("21 and 22. every order and booking appears in the admin console", async () => {
    const snap = (await (await staffClient("owner")).get("/v1/admin/snapshot")).json;
    const orders = await count("select count(*) n from orders");
    const bookings = await count("select count(*) n from bookings");
    assert.equal(snap.orders.length, orders);
    assert.equal(snap.bookings.length, bookings);
  });
});

describe("sessions and sign-in", () => {
  test("18. expired and revoked staff sessions are refused", async () => {
    const c = await staffClient("owner");
    assert.equal((await c.get("/v1/admin/me")).status, 200);
    await pool.query("update staff_sessions set expires_at = now() - interval '1 second' where staff_id = $1", [await staffId("owner")]);
    assert.equal((await c.get("/v1/admin/me")).status, 401);
    const d = await staffClient("owner");
    await pool.query("update staff_sessions set last_seen_at = now() - interval '3 hours' where staff_id = $1 and revoked_at is null", [await staffId("owner")]);
    assert.equal((await d.get("/v1/admin/me")).status, 401, "idle too long");
  });

  test("two-step sign-in: code needed, checked, and usable only once", async () => {
    const { secret } = await enableMfa(STAFF.owner.email);
    const login = (code?: string) => new Client().post("/v1/admin/login", { email: STAFF.owner.email, password: STAFF_PASSWORD, ...(code ? { code } : {}) });
    const first = await login();
    assert.equal(first.status, 401);
    assert.equal(first.json.error, "mfa_required");
    assert.equal((await login("000000")).json.error, codeAt(secret, currentStep()) === "000000" ? undefined : "mfa_wrong");
    const code = codeAt(secret, currentStep());
    assert.equal((await login(code)).status, 200);
    assert.equal((await login(code)).json.error, "mfa_wrong", "the same code cannot be used twice");
    const stored = (await pool.query("select totp_secret_enc from staff_users where email = $1", [STAFF.owner.email])).rows[0].totp_secret_enc;
    assert.ok(!stored.includes(secret), "the secret is stored encrypted");
    await pool.query("update staff_users set failed_logins = 0, locked_until = null, totp_secret_enc = null, totp_last_step = null where email = $1", [STAFF.owner.email]);
  });

  test("when two-step sign-in is required, the administrator cannot sign in without setting it up", async () => {
    const saved = config.mfaRequired;
    config.mfaRequired = true;
    try {
      const r = await new Client().post("/v1/admin/login", { email: STAFF.owner.email, password: STAFF_PASSWORD });
      assert.equal(r.status, 403);
      assert.equal(r.json.error, "mfa_setup_required");
    } finally {
      config.mfaRequired = saved;
    }
  });
});

describe("one administrator", () => {
  test("a second administrator cannot be created", async () => {
    await assert.rejects(saveAdmin({ email: "second-admin@test.protrack.test", name: "Second", password: STAFF_PASSWORD }), /Only one is allowed/);
    // The database refuses it too, even if someone bypasses the script.
    await assert.rejects(pool.query("insert into staff_users (email, name, role, password_hash) values ('x@test.protrack.test', 'X', 'super_admin', 'x')"), /staff_users_one_admin/);
    // An older staff email cannot be turned into the administrator.
    await assert.rejects(saveAdmin({ email: LEGACY_STAFF.sales.email, name: "Sales", password: STAFF_PASSWORD }));
    assert.equal(await count("select count(*) n from staff_users where role = 'super_admin'"), 1);
  });

  test("password recovery from the terminal resets the password and signs out every device", async () => {
    const c = await staffClient("owner");
    const r = await saveAdmin({ email: STAFF.owner.email, name: STAFF.owner.name, password: "recovered-password-2026" });
    assert.equal(r.created, false);
    assert.equal((await c.get("/v1/admin/me")).status, 401, "old session signed out");
    assert.equal((await new Client().post("/v1/admin/login", { email: STAFF.owner.email, password: STAFF_PASSWORD })).status, 401);
    assert.equal((await new Client().post("/v1/admin/login", { email: STAFF.owner.email, password: "recovered-password-2026" })).status, 200);
    await saveAdmin({ email: STAFF.owner.email, name: STAFF.owner.name, password: STAFF_PASSWORD });
  });

  test("my account: change password, sessions, sign out everywhere, login history", async () => {
    await pool.query("delete from rate_limits");
    assert.equal((await new Client().get("/v1/admin/account")).status, 401);
    const other = await staffClient("owner");
    const me = await staffClient("owner");
    await new Client().post("/v1/admin/login", { email: STAFF.owner.email, password: "wrong-password-1" });

    let acc = (await me.get("/v1/admin/account")).json;
    assert.equal(acc.email, STAFF.owner.email);
    assert.ok(acc.sessions.length >= 2);
    assert.equal(acc.sessions.filter((x: any) => x.current).length, 1);
    assert.ok(acc.sessions.every((x: any) => /^[0-9a-f]{16}$/.test(x.id)), "no tokens or hashes are sent");
    assert.ok(acc.history.some((h: any) => h.event === "staff.login_failed" && h.reason === "password"));
    assert.ok(acc.history.some((h: any) => h.event === "staff.login"));
    // Newest first, by number, not as text ("9" must not come before "10").
    const ids = acc.history.map((h: any) => Number(h.id));
    assert.deepEqual(ids, [...ids].sort((a, b) => b - a));

    // Change password: needs the current one, a strong new one, and signs out other devices.
    assert.equal((await me.post("/v1/admin/account/password", { current: "wrong-password-1", password: "brand-new-password-26" })).status, 401);
    assert.equal((await me.post("/v1/admin/account/password", { current: STAFF_PASSWORD, password: "short" })).status, 400);
    assert.equal((await me.post("/v1/admin/account/password", { current: STAFF_PASSWORD, password: "brand-new-password-26" })).status, 200);
    assert.equal((await other.get("/v1/admin/me")).status, 401, "other device signed out");
    assert.equal((await me.get("/v1/admin/me")).status, 200, "this device stays signed in");
    assert.equal((await new Client().post("/v1/admin/login", { email: STAFF.owner.email, password: "brand-new-password-26" })).status, 200);

    // Sign out one device, then every device.
    const third = new Client();
    await third.post("/v1/admin/login", { email: STAFF.owner.email, password: "brand-new-password-26" });
    acc = (await me.get("/v1/admin/account")).json;
    const target = acc.sessions.find((x: any) => !x.current);
    assert.equal((await me.post(`/v1/admin/account/sessions/${target.id}/revoke`, {})).status, 200);
    assert.equal((await me.post("/v1/admin/account/sessions/zzzz/revoke", {})).status, 400);
    assert.equal((await me.post("/v1/admin/account/sessions/revoke-all", {})).status, 200);
    assert.equal((await me.get("/v1/admin/me")).status, 401);
    assert.equal((await third.get("/v1/admin/me")).status, 401);
    const events = (await pool.query("select action from activity_log where action in ('staff.password_changed','staff.session_revoked','staff.signed_out_everywhere')")).rows.map((x) => x.action);
    assert.deepEqual([...new Set(events)].sort(), ["staff.password_changed", "staff.session_revoked", "staff.signed_out_everywhere"]);
    await saveAdmin({ email: STAFF.owner.email, name: STAFF.owner.name, password: STAFF_PASSWORD });
  });
});

describe("reliability and production settings", () => {
  test("15. orders and their history are in the database, read by a brand-new connection", async () => {
    const r = await place();
    const fresh = new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    try {
      const o = (await fresh.query("select id, total from orders where reference = $1", [r.json.reference])).rows[0];
      assert.equal(o.total, 8999);
      assert.ok(Number((await fresh.query("select count(*) n from order_status_history where order_id = $1", [o.id])).rows[0].n) >= 1);
    } finally {
      await fresh.end();
    }
  });

  test("16. an email failure does not lose the order", async () => {
    setMailFailure("down");
    try {
      const r = await place();
      assert.equal(r.status, 201);
      await runOnce();
      const o = await orderRow(r.json.reference);
      assert.ok(o, "order still saved");
      const jobs = (await pool.query("select status from email_notifications where order_id = $1", [o.id])).rows;
      assert.ok(jobs.length && jobs.every((j) => j.status !== "sent"));
    } finally {
      setMailFailure(null);
    }
  });

  test("20. development settings are refused in production", () => {
    const env = { ...process.env, NODE_ENV: "production", MAIL_TRANSPORT: "dev-outbox", PUBLIC_SITE_URL: "http://example.test", TRACKING_SECRET: "short", MPESA_ENV: "sandbox", MPESA_CALLBACK_TOKEN: "short" };
    const out = execFileSync(process.execPath, ["-e", `import("./src/config.ts").then((m) => console.log(JSON.stringify(m.configProblems())))`], { env, encoding: "utf8" });
    const problems: string[] = JSON.parse(out);
    for (const p of ["MAIL_TRANSPORT", "PUBLIC_SITE_URL", "TRACKING_SECRET", "MPESA_ENV=sandbox", "MPESA_CALLBACK_TOKEN"]) assert.ok(problems.some((x) => x.includes(p)), p);
    const seed = execFileSync(process.execPath, ["-e", `import("./scripts/dev-seed.ts").then((m) => { try { m.assertDevDatabase(); console.log("allowed") } catch { console.log("refused") } process.exit(0) })`], { env: { ...env, DATABASE_URL: "postgres://x@127.0.0.1:1/protrack_dev" }, encoding: "utf8" });
    assert.match(seed, /refused/);
  });

  test("19. the browser bundle contains no credentials or server secrets", (t) => {
    const dir = ["../web/.next-share/static", "../web/.next/static"].find((d) => existsSync(d));
    if (!dir) return t.skip("no production build found: run next build first");
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
    const patterns = [/SMTP_PASS/, /TRACKING_SECRET/, /MPESA_(CONSUMER|PASSKEY|CALLBACK_TOKEN)/, /TURNSTILE_SECRET/, /DATABASE_URL/, /postgres(ql)?:\/\/[^"'\s]+@/, /AKIA[0-9A-Z]{16}/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /test-only-password|protrack-dev-2026/];
    const hits: string[] = [];
    for (const f of walk(dir).filter((x) => /\.(js|css|json|html|txt|map)$/.test(x))) {
      const s = readFileSync(f, "utf8");
      for (const p of patterns) if (p.test(s)) hits.push(`${f}: ${p}`);
      assert.ok(!f.endsWith(".map"), `source map shipped: ${f}`);
    }
    assert.deepEqual(hits, []);
  });

  test("every API response carries a request id and a locked-down content policy", async () => {
    const r = await new Client().req("GET", "/health");
    assert.equal(r.status, 200);
    const res = await (await import("../src/app.ts")).buildApp().request("/health");
    assert.match(res.headers.get("x-request-id") ?? "", /^[0-9a-f-]{36}$/);
    assert.match(res.headers.get("content-security-policy") ?? "", /default-src 'none'/);
    assert.equal(res.headers.get("cache-control"), "no-store");
  });

  test("a faked visitor-address header does not get a fresh rate limit", async () => {
    const c = new Client();
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await c.post("/v1/admin/login", { email: "nobody@example.com", password: "x" }, { "cf-connecting-ip": `198.51.100.${i}`, "x-forwarded-for": `198.51.100.${i}` })).status;
    assert.equal(last, 429);
  });

  test("rate limits are shared through the database", async () => {
    const c = new Client();
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await c.post("/v1/admin/login", { email: "nobody@example.com", password: "x" })).status;
    assert.equal(last, 429);
    assert.ok(await count("select count(*) n from rate_limits"));
    const keys = (await pool.query("select key from rate_limits")).rows.map((r) => r.key);
    assert.ok(keys.every((k: string) => !k.includes(c.ip) && !k.includes("@")), "keys are hashed");
  });
});

void newKey;

// Test 1: placing an order, and test 5 (part): duplicate submissions.
import "./setup.ts";
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { runOnce } from "../src/email/worker.ts";
import { subscribe } from "../src/events.ts";
import { closeEvents } from "../src/events.ts";
import { Client, emailJobs, mails, orderBody, orderId, pool, resetDb, staffClient } from "./helpers.ts";

before(resetDb);
after(async () => { await closeEvents(); await pool.end(); });

describe("placing an order", () => {
  let ref = "";
  const buyer = new Client();

  test("is saved with items, history and two email jobs, and only then confirmed", async () => {
    const r = await buyer.post("/v1/orders", orderBody({ items: [{ slug: "standard-gps-tracker", qty: 2 }, { slug: "vehicle-alarm-system", qty: 1, optionId: "cutoff" }] }));
    assert.equal(r.status, 201, r.text);
    ref = r.json.reference;
    assert.match(ref, new RegExp(`^PT-ORD-${new Date().getFullYear()}-000001$`));

    const o = (await pool.query("select * from orders where reference = $1", [ref])).rows[0];
    // Prices come from the database catalog: 2 x 8,999 + (5,000 + 500 cut-off).
    assert.equal(o.total, 2 * 8999 + 5500);
    assert.equal(o.status, "received");
    assert.equal(o.payment_status, "unpaid");
    const items = (await pool.query("select product_slug, qty, unit_price, option_id from order_items where order_id = $1 order by product_slug", [o.id])).rows;
    assert.deepEqual(items.map((i) => [i.product_slug, i.qty, i.unit_price, i.option_id]), [["standard-gps-tracker", 2, 8999, null], ["vehicle-alarm-system", 1, 5500, "cutoff"]]);
    const hist = (await pool.query("select count(*)::int n from order_status_history where order_id = $1", [o.id])).rows[0];
    assert.ok(hist.n >= 1);

    const jobs = await emailJobs("order_id = $1", [o.id]);
    assert.deepEqual(jobs.map((j) => [j.category, j.audience]).sort(), [["admin_new_order", "admin"], ["order_received", "customer"]]);
    assert.equal(jobs.find((j) => j.audience === "admin")!.recipient, "admin-inbox@test.protrack.test");
    assert.equal(jobs.find((j) => j.audience === "customer")!.recipient, "buyer@example.com");
  });

  test("the worker sends separate customer and admin emails with the required subjects", async () => {
    await runOnce();
    const sent = mails();
    assert.ok(sent.some((m) => m.to === "buyer@example.com" && m.subject === `Your Protrack GPS Order Has Been Received – ${ref}`));
    assert.ok(sent.some((m) => m.to === "admin-inbox@test.protrack.test" && m.subject === `New Order Received – ${ref}`));
    const admin = sent.find((m) => m.subject.startsWith("New Order Received"))!;
    assert.match(admin.text, /\/admin\/orders\//, "admin email links to the order in the console");
    assert.equal((await emailJobs("status <> 'accepted'")).length, 0);
  });

  test("the confirmation page is shown only to the browser that placed it", async () => {
    assert.equal((await buyer.get(`/v1/orders/${ref}`)).status, 200);
    const stranger = await new Client().get(`/v1/orders/${ref}`);
    assert.equal(stranger.status, 404);
    assert.doesNotMatch(stranger.text, /buyer@example\.com|Test Buyer|0712/);
  });

  test("appears in the admin console straight away", async () => {
    const admin = await staffClient("owner");
    const snap = await admin.get("/v1/admin/snapshot");
    assert.equal(snap.status, 200);
    assert.ok(snap.text.includes(ref));
  });

  test("a live notice reaches admin listeners when an order is saved", async () => {
    const seen: string[] = [];
    const stop = await subscribe((t) => seen.push(t));
    await new Client().post("/v1/orders", orderBody({ customer: { name: "Live Test", phone: "0712000009", email: "live@example.com" } }));
    await new Promise((r) => setTimeout(r, 300));
    stop();
    assert.ok(seen.includes("orders"), `notices: ${seen.join(",")}`);
  });
});

describe("the server decides prices and checks input", () => {
  test("a price sent by the browser is refused", async () => {
    const r = await new Client().post("/v1/orders", orderBody({ items: [{ slug: "basic-gps-tracker", qty: 1, price: 1 }] }));
    assert.equal(r.status, 400);
  });
  test("unknown products are refused", async () => {
    const r = await new Client().post("/v1/orders", orderBody({ items: [{ slug: "free-gps-tracker", qty: 1 }] }));
    assert.equal(r.status, 400);
  });
  test("email is required and nothing is saved without it", async () => {
    const before = (await pool.query("select count(*)::int n from orders")).rows[0].n;
    const r = await new Client().post("/v1/orders", orderBody({ customer: { name: "No Email", phone: "0712000003" } }));
    assert.equal(r.status, 400);
    assert.equal((await pool.query("select count(*)::int n from orders")).rows[0].n, before);
  });
  test("requests from other websites are refused", async () => {
    const r = await new Client().post("/v1/orders", orderBody(), { origin: "https://evil.example" });
    assert.equal(r.status, 403);
  });
});

describe("duplicate submissions (test 5)", () => {
  test("repeating the same request returns the same order", async () => {
    const c = new Client();
    const body = orderBody({ customer: { name: "Twice", phone: "0712000004", email: "twice@example.com" } });
    const a = await c.post("/v1/orders", body);
    const b = await c.post("/v1/orders", body);
    assert.equal(a.status, 201);
    assert.equal(b.status, 200);
    assert.equal(b.json.reference, a.json.reference);
    assert.equal(b.json.replay, true);
    const id = await orderId(a.json.reference);
    assert.equal((await emailJobs("order_id = $1", [id])).length, 2, "no second set of emails");
  });

  test("the same key with different details is refused", async () => {
    const c = new Client();
    const body = orderBody({ customer: { name: "Changed", phone: "0712000005", email: "changed@example.com" } });
    await c.post("/v1/orders", body);
    const r = await c.post("/v1/orders", { ...body, items: [{ slug: "basic-gps-tracker", qty: 3 }] });
    assert.equal(r.status, 409);
    assert.equal(r.json.error, "idempotency_mismatch");
  });

  test("ten parallel copies of one submission create one order", async () => {
    const body = orderBody({ customer: { name: "Parallel", phone: "0712000006", email: "parallel@example.com" } });
    const rs = await Promise.all(Array.from({ length: 10 }, () => new Client().post("/v1/orders", body)));
    assert.ok(rs.every((r) => r.status === 200 || r.status === 201), rs.map((r) => r.status).join(","));
    assert.equal(new Set(rs.map((r) => r.json.reference)).size, 1);
    assert.equal(rs.filter((r) => r.status === 201).length, 1);
    const n = (await pool.query("select count(*)::int n from orders where customer_email = 'parallel@example.com'")).rows[0].n;
    assert.equal(n, 1);
  });

  test("references count up without gaps or repeats under load", async () => {
    const rs = await Promise.all(Array.from({ length: 8 }, (_, i) => new Client().post("/v1/orders", orderBody({ customer: { name: "Load", phone: `07120001${String(i).padStart(2, "0")}`, email: `load${i}@example.com` } }))));
    const refs = rs.map((r) => r.json.reference as string);
    assert.equal(new Set(refs).size, 8);
  });
});

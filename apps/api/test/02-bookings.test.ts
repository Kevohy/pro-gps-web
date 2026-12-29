// Test 2: installation bookings. Test 3: order and booking statuses stay in step.
// Test 5 (part): duplicate bookings and technician clashes.
import "./setup.ts";
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { runOnce } from "../src/email/worker.ts";
import { closeEvents } from "../src/events.ts";
import { bookingBody, bookingId, Client, day, emailJobs, mails, orderBody, orderId, pool, resetDb, staffClient } from "./helpers.ts";

before(resetDb);
after(async () => { await closeEvents(); await pool.end(); });

const act = (c: Client, kind: "orders" | "bookings", id: string, action: string, payload: Record<string, unknown> = {}) =>
  c.post(`/v1/admin/${kind}/${id}/actions`, { action, payload });

describe("booking an installation", () => {
  let ref = "";
  test("is saved as requested (pending) with customer and admin emails", async () => {
    const r = await new Client().post("/v1/bookings", bookingBody());
    assert.equal(r.status, 201, r.text);
    ref = r.json.reference;
    assert.match(ref, new RegExp(`^PT-BKG-${new Date().getFullYear()}-000001$`));
    const b = (await pool.query("select status, confirmed_date, technician_id from bookings where reference = $1", [ref])).rows[0];
    assert.equal(b.status, "requested");
    assert.equal(b.confirmed_date, null, "not confirmed until staff confirm it");
    assert.equal(b.technician_id, null);

    await runOnce();
    const sent = mails();
    assert.ok(sent.some((m) => m.to === "booker@example.com" && m.subject === `Your Installation Booking Request – ${ref}`));
    assert.ok(sent.some((m) => m.to === "admin-inbox@test.protrack.test" && m.subject === `New Installation Booking – ${ref}`));
  });

  test("the same customer cannot book the same time twice", async () => {
    const r = await new Client().post("/v1/bookings", bookingBody());
    assert.equal(r.status, 409);
    assert.equal(r.json.error, "duplicate_booking");
  });

  test("dates in the past or too far ahead are refused", async () => {
    assert.equal((await new Client().post("/v1/bookings", bookingBody({ preferred: { date: day(0), slot: "morning" } }))).status, 400);
    assert.equal((await new Client().post("/v1/bookings", bookingBody({ preferred: { date: day(120), slot: "morning" } }))).status, 400);
  });

  test("the administrator confirms a booking; technician fields are refused", async () => {
    const owner = await staffClient("owner");
    const a = await bookingId(ref);
    // There are no technician accounts any more: a technician id is not accepted.
    const legacy = (await pool.query("select id from staff_users where role = 'technician' limit 1")).rows[0].id;
    assert.equal((await act(owner, "bookings", a, "confirm", { technicianId: legacy })).status, 400);
    assert.equal((await act(owner, "bookings", a, "assign_technician", {})).status, 409);
    const confirm = await act(owner, "bookings", a, "confirm");
    assert.equal(confirm.status, 200, confirm.text);
    assert.equal((await pool.query("select status, technician_id from bookings where id = $1", [a])).rows[0].status, "confirmed");
  });
});

describe("order and booking statuses stay in step (test 3)", () => {
  test("confirming, starting and completing a linked booking updates the order", async () => {
    const order = await new Client().post("/v1/orders", orderBody({ customer: { name: "Linked", phone: "0712000050", email: "linked@example.com" } }));
    const oId = await orderId(order.json.reference);
    const bk = await new Client().post("/v1/bookings", bookingBody({
      customer: { name: "Linked", phone: "0712000050", email: "linked@example.com" },
      orderReference: order.json.reference,
      preferred: { date: day(4), slot: "midday" },
    }));
    assert.equal(bk.status, 201, bk.text);
    const bId = await bookingId(bk.json.reference);
    assert.equal((await pool.query("select order_id from bookings where id = $1", [bId])).rows[0].order_id, oId);

    const owner = await staffClient("owner");
    assert.equal((await act(owner, "bookings", bId, "confirm")).status, 200);
    let o = (await pool.query("select status, installation_status from orders where id = $1", [oId])).rows[0];
    assert.equal(o.installation_status, "scheduled");

    // The administrator starts and completes the job (no technician account is needed).
    assert.equal((await act(owner, "bookings", bId, "start")).status, 200);
    const done = await act(owner, "bookings", bId, "complete");
    assert.equal(done.status, 200, done.text);
    const b = (await pool.query("select status from bookings where id = $1", [bId])).rows[0];
    o = (await pool.query("select installation_status from orders where id = $1", [oId])).rows[0];
    assert.equal(b.status, "completed");
    assert.equal(o.installation_status, "completed");

    // Each real change queued one customer email; none were queued twice.
    const cats = (await emailJobs("booking_id = $1 and audience = 'customer'", [bId])).map((j) => j.category);
    assert.ok(cats.includes("booking_confirmed"), cats.join(","));
    assert.ok(cats.includes("installation_completed"), cats.join(","));
    assert.equal(cats.length, new Set(cats).size);
  });

  test("an action that does not fit the current status is refused", async () => {
    const r = await new Client().post("/v1/bookings", bookingBody({ customer: { name: "Early", phone: "0712000060", email: "early@example.com" }, preferred: { date: day(6), slot: "morning" } }));
    const owner = await staffClient("owner");
    const res = await act(owner, "bookings", await bookingId(r.json.reference), "complete");
    assert.equal(res.status, 409);
    assert.equal(res.json.error, "invalid_transition");
  });
});

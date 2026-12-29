// Test 2: installation bookings. Test 3: order and booking statuses stay in step.
// Test 5 (part): duplicate bookings and technician clashes.
import "./setup.ts";
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { runOnce } from "../src/email/worker.ts";
import { closeEvents } from "../src/events.ts";
import { bookingBody, bookingId, Client, day, emailJobs, mails, orderBody, orderId, pool, resetDb, staffClient, staffId } from "./helpers.ts";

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

  test("a technician cannot be double-booked in one slot", async () => {
    const support = await staffClient("support");
    const t1 = await staffId("tech1");
    const a = await bookingId(ref);
    const confirm = await act(support, "bookings", a, "confirm", { technicianId: t1 });
    assert.equal(confirm.status, 200, confirm.text);

    const other = await new Client().post("/v1/bookings", bookingBody({ customer: { name: "Other Booker", phone: "0712000099", email: "other@example.com" } }));
    assert.equal(other.status, 201);
    const b = await bookingId(other.json.reference);
    const clash = await act(support, "bookings", b, "confirm", { technicianId: t1 });
    assert.equal(clash.status, 409);
    assert.equal(clash.json.error, "technician_busy");
    // Nothing from the refused action was kept.
    const row = (await pool.query("select status, technician_id from bookings where id = $1", [b])).rows[0];
    assert.equal(row.status, "requested");
    assert.equal(row.technician_id, null);
    // Another technician is fine.
    assert.equal((await act(support, "bookings", b, "confirm", { technicianId: await staffId("tech2") })).status, 200);
  });

  test("a technician cannot confirm bookings", async () => {
    const r = await new Client().post("/v1/bookings", bookingBody({ customer: { name: "Third", phone: "0712000098", email: "third@example.com" }, preferred: { date: day(5), slot: "afternoon" } }));
    const tech = await staffClient("tech1");
    assert.equal((await act(tech, "bookings", await bookingId(r.json.reference), "confirm")).status, 403);
  });
});

describe("order and booking statuses stay in step (test 3)", () => {
  test("confirming, assigning and completing a linked booking updates the order", async () => {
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

    assert.equal((await act(owner, "bookings", bId, "assign_technician", { technicianId: await staffId("tech1") })).status, 200);
    o = (await pool.query("select installation_status from orders where id = $1", [oId])).rows[0];
    assert.equal(o.installation_status, "technician_assigned");

    // Only the assigned technician (tech1) may start or complete the job.
    const tech2 = await staffClient("tech2");
    assert.equal((await act(tech2, "bookings", bId, "start")).status, 403, "another technician is refused");
    assert.equal((await act(tech2, "orders", oId, "add_note", { note: "Not my job" })).status, 403);
    const tech = await staffClient("tech1");
    assert.equal((await act(tech, "bookings", bId, "start")).status, 200);
    const done = await act(tech, "bookings", bId, "complete");
    assert.equal(done.status, 200, done.text);
    const b = (await pool.query("select status from bookings where id = $1", [bId])).rows[0];
    o = (await pool.query("select installation_status from orders where id = $1", [oId])).rows[0];
    assert.equal(b.status, "completed");
    assert.equal(o.installation_status, "completed");

    // Each real change queued one customer email; none were queued twice.
    const cats = (await emailJobs("booking_id = $1 and audience = 'customer'", [bId])).map((j) => j.category);
    assert.ok(cats.includes("booking_confirmed"), cats.join(","));
    assert.ok(cats.includes("technician_assigned"), cats.join(","));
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

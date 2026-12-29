import type pg from "pg";
import { one, pool, q, tx } from "./db.ts";
import { bookingActionsFor, bookingCustomerText, bookingLabel, canBooking, SLOTS, type BookingAction, type BookingState, type BookingStatus, type Role, type SlotId } from "./domain.ts";
import { queueBookingCustomerEmail, queueNewBookingEmails, enqueue, bookingPayload } from "./email/outbox.ts";
import { assignTechnicianTo, completeInstallation, emailSummary, resendWithin, technicianClash } from "./orders.ts";
import { activity, adminNotify, bookingHistory, customerFor, orderHistory, type Actor } from "./records.ts";
import { bad, conflict, forbidden, fmtDay, nairobiToday, nairobiYear, notFound, sha256, stableHash, token } from "./util.ts";
import type { ActionPayload, BookingInput } from "./validate.ts";

type Row = Record<string, any>;

const isUnique = (e: unknown, constraint: string) => (e as { code?: string; constraint?: string }).code === "23505" && (e as { constraint?: string }).constraint === constraint;

const OTHER_SERVICES: Record<string, string> = { "own-device": "A tracker I already have" };

/**
 * Saves a booking request with its history, admin notification and two email jobs in
 * one transaction. A request stays "Booking Requested" until staff confirm it.
 */
export async function createBooking(input: BookingInput, ip: string) {
  const { idempotencyKey, ...rest } = input;
  const requestHash = stableHash(rest);

  const replay = async () => {
    const ex = await one<{ id: string; reference: string; request_hash: string }>(pool, `select id, reference, request_hash from bookings where idempotency_key = $1`, [idempotencyKey]);
    if (!ex) return null;
    if (ex.request_hash !== requestHash) throw conflict("This booking was already submitted with different details. Refresh the page and try again.", "idempotency_mismatch");
    return { id: ex.id, reference: ex.reference, replay: true, confirmationToken: null as string | null };
  };
  const existing = await replay();
  if (existing) return existing;

  try {
    return await tx(async (c) => {
      const product = await one<{ slug: string; name: string }>(c, `select slug, name from products where slug = $1 and active`, [input.service]);
      const label = product?.name ?? OTHER_SERVICES[input.service];
      if (!label) throw bad("Choose what you would like installed.");

      // A linked order must belong to the same email address, so nobody can attach to someone else's order.
      let orderId: string | null = null;
      if (input.orderReference) {
        const o = await one<{ id: string }>(c, `select id from orders where reference = $1 and lower(customer_email) = $2`, [input.orderReference, input.customer.email]);
        if (!o) throw bad("We could not find that order for this email address. Check the order reference, or leave it blank.", "order_not_found");
        orderId = o.id;
      }

      // The same person asking for the same slot twice gets one booking, not two.
      const dup = await one<{ reference: string }>(
        c,
        `select reference from bookings where lower(customer_email) = $1 and preferred_date = $2 and preferred_slot = $3 and service = $4
           and status in ('requested','awaiting_confirmation') and created_at > now() - interval '1 day'`,
        [input.customer.email, input.preferred.date, input.preferred.slot, input.service],
      );
      if (dup) throw conflict(`You already asked for this time (booking ${dup.reference}). We will call you to confirm it.`, "duplicate_booking");

      const customerId = await customerFor(c, { name: input.customer.name, email: input.customer.email, phone: input.customer.phone, county: input.address.county, town: input.address.town });
      const reference = (await one<{ r: string }>(c, `select next_reference('BKG', $1) as r`, [nairobiYear()]))!.r;
      const confirmationToken = token();
      const v = input.vehicle;
      const b = (await one<{ id: string }>(
        c,
        `insert into bookings (reference, idempotency_key, request_hash, customer_id, customer_name, customer_email, customer_phone, order_id,
           service, service_label, vehicle_type, vehicle_make, vehicle_model, vehicle_year, vehicle_reg, county, town, location, place,
           preferred_date, preferred_slot, instructions, confirmation_token_hash, confirmation_expires_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23, now() + interval '7 days') returning id`,
        [reference, idempotencyKey, requestHash, customerId, input.customer.name, input.customer.email, input.customer.phone, orderId,
          input.service, label, v.type, v.make, v.model, v.year ?? null, v.reg ?? null, input.address.county, input.address.town,
          input.address.location, input.address.place, input.preferred.date, input.preferred.slot, input.notes ?? null, sha256(confirmationToken)],
      ))!;

      const actor: Actor = { type: "customer", name: input.customer.name, ip };
      await bookingHistory(c, b.id, { field: "booking", to: "requested", action: "Booking requested on the website", customerMessage: bookingCustomerText.requested }, actor);
      if (orderId) await orderHistory(c, orderId, { field: "event", action: `Customer requested installation booking ${reference}`, customerMessage: `You asked for installation on ${fmtDay(input.preferred.date)}. We will confirm the time.` }, actor);
      const jobs = await queueNewBookingEmails(c, b.id);
      await bookingHistory(c, b.id, { field: "event", action: "Confirmation emails queued (customer and administrator)" }, { type: "system", name: "System" });
      await adminNotify(c, {
        type: "new_booking",
        title: "New Installation Booking",
        lines: [reference, `${input.customer.name} · ${label}`, `${fmtDay(input.preferred.date)}, ${SLOTS[input.preferred.slot]}`],
        href: `/admin/bookings?open=${b.id}`,
        bookingId: b.id,
        dedupeKey: `new_booking:${b.id}`,
      });
      await activity(c, actor, "booking.created", { type: "booking", id: b.id, ref: reference }, { emailJobs: jobs });
      return { id: b.id, reference, replay: false, confirmationToken };
    });
  } catch (e) {
    if (isUnique(e, "bookings_idempotency_key_key")) {
      const r = await replay();
      if (r) return r;
    }
    throw e;
  }
}

/* ---------------- Views ---------------- */

export async function bookingRows(db: pg.Pool | pg.PoolClient, where = "true", values: unknown[] = [], limit = 1000) {
  const rows = await q<Row>(db, `select b.*, o.reference as order_reference, s.name as technician_name from bookings b
      left join orders o on o.id = b.order_id left join staff_users s on s.id = b.technician_id
      where ${where} order by b.created_at desc limit ${Number(limit)}`, values);
  if (!rows.length) return [];
  const ids = rows.map((b) => b.id);
  const history = await q<Row>(db, `select * from booking_status_history where booking_id = any($1) order by id`, [ids]);
  return rows.map((b) => ({ b, history: history.filter((h) => h.booking_id === b.id) }));
}

export async function adminBookings(db: pg.Pool | pg.PoolClient, role: Role, where = "true", values: unknown[] = []) {
  const rows = await bookingRows(db, where, values);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.b.id);
  const notes = await q<Row>(db, `select * from internal_notes where entity_type = 'booking' and entity_id = any($1) order by id`, [ids]);
  const emails = await q<Row>(db, `select * from email_notifications where booking_id = any($1) order by created_at`, [ids]);
  return rows.map(({ b, history }) => {
    const events = [
      ...history.map((h) => ({
        id: `h${h.id}`, at: h.created_at, action: h.action, by: h.actor_name,
        kind: h.field === "technician" ? "assignment" : h.field === "appointment" ? "installation" : h.field === "event" ? "system" : "status",
        from: h.from_status ?? undefined, to: h.to_status ?? undefined, customerText: h.customer_message ?? undefined,
      })),
      ...notes.filter((n) => n.entity_id === b.id).map((n) => ({ id: `n${n.id}`, at: n.created_at, action: "Internal note", by: n.staff_name, kind: "note", note: n.body, internal: true })),
    ].sort((x, y) => +new Date(x.at) - +new Date(y.at));
    return {
      id: b.id,
      number: b.reference,
      createdAt: b.created_at,
      updatedAt: b.updated_at,
      customerId: b.customer_id,
      customer: { name: b.customer_name, phone: b.customer_phone, email: b.customer_email },
      service: b.service,
      product: b.service_label,
      vehicle: { type: b.vehicle_type, make: b.vehicle_make, model: b.vehicle_model, year: b.vehicle_year ?? undefined, reg: b.vehicle_reg ?? undefined },
      address: { county: b.county, town: b.town, location: b.location, place: b.place },
      preferred: { date: b.preferred_date, slot: b.preferred_slot },
      confirmed: b.confirmed_date ? { date: b.confirmed_date, slot: b.confirmed_slot } : undefined,
      technicianId: b.technician_id ?? undefined,
      status: b.status,
      orderId: b.order_id ?? undefined,
      orderNumber: b.order_reference ?? undefined,
      notes: b.instructions ?? undefined,
      history: events,
      emails: emails.filter((e) => e.booking_id === b.id).map(emailSummary),
      actions: bookingActionsFor(b as BookingState).filter((a) => canBooking(role, a)),
    };
  });
}

export async function customerBooking(db: pg.Pool | pg.PoolClient, bookingId: string) {
  const [r] = await bookingRows(db, "b.id = $1", [bookingId]);
  if (!r) return null;
  const b = r.b;
  return {
    reference: b.reference,
    createdAt: b.created_at,
    status: b.status,
    statusLabel: bookingLabel[b.status as BookingStatus],
    customer: { name: b.customer_name, email: b.customer_email, phone: b.customer_phone },
    service: b.service_label,
    vehicle: { type: b.vehicle_type, make: b.vehicle_make, model: b.vehicle_model, year: b.vehicle_year ?? undefined, reg: b.vehicle_reg ?? undefined },
    address: { county: b.county, town: b.town, location: b.location, place: b.place },
    preferred: { date: b.preferred_date, slot: b.preferred_slot },
    confirmed: b.confirmed_date ? { date: b.confirmed_date, slot: b.confirmed_slot } : undefined,
    technician: b.technician_name ? String(b.technician_name).split(" ")[0] : undefined,
    orderReference: b.order_reference ?? undefined,
    instructions: b.instructions ?? undefined,
    timeline: r.history.filter((h) => h.customer_message).map((h) => ({
      at: h.created_at, status: h.field === "booking" ? h.to_status : null,
      label: h.field === "booking" && h.to_status ? bookingLabel[h.to_status as BookingStatus] : h.action, message: h.customer_message,
    })),
  };
}

/* ---------------- Staff actions ---------------- */

export async function bookingAction(staff: Actor & { id: string; role: Role }, bookingId: string, action: BookingAction, p: ActionPayload) {
  if (!canBooking(staff.role, action)) throw forbidden();
  try {
    await tx(async (c) => {
      const b = await one<Row>(c, `select * from bookings where id = $1 for update`, [bookingId]);
      if (!b) throw notFound("Booking not found");
      // Technicians work only on jobs assigned to them.
      if (staff.role === "technician" && b.technician_id !== staff.id) throw forbidden("Only the technician assigned to this job can update it.");
      if (!bookingActionsFor(b as BookingState).includes(action)) throw conflict("This action is not available for the booking's current status. Refresh to see the latest.", "invalid_transition");
      const order = b.order_id ? await one<Row>(c, `select * from orders where id = $1 for update`, [b.order_id]) : null;

      const setStatus = async (to: BookingStatus, act: string, msg: string | null = bookingCustomerText[to]) => {
        if (b.status === to) return null;
        await c.query(`update bookings set status = $2, updated_at = now() where id = $1`, [b.id, to]);
        const h = await bookingHistory(c, b.id, { field: "booking", from: b.status, to, action: act, customerMessage: msg }, staff);
        b.status = to;
        return h;
      };
      const email = async (category: Parameters<typeof queueBookingCustomerEmail>[2], key: string | number, extra = {}) => {
        const pl = await bookingPayload(c, b.id, extra);
        await enqueue(c, { dedupeKey: `booking:${b.id}:${category}:${key}`, category, audience: "customer", recipient: pl.customerEmail, orderId: b.order_id, bookingId: b.id, payload: pl, createdBy: staff.name });
      };
      const setAppointment = async (date: string, slot: SlotId, act: string) => {
        if (date <= nairobiToday() && date !== b.confirmed_date) throw bad("Choose a date from tomorrow onwards.");
        await c.query(`update bookings set confirmed_date = $2, confirmed_slot = $3, updated_at = now() where id = $1`, [b.id, date, slot]);
        await bookingHistory(c, b.id, { field: "appointment", from: b.confirmed_date ? `${b.confirmed_date} ${b.confirmed_slot}` : null, to: `${date} ${slot}`, action: act }, staff);
        b.confirmed_date = date;
        b.confirmed_slot = slot;
      };

      switch (action) {
        case "mark_awaiting":
          await setStatus("awaiting_confirmation", "Marked as awaiting confirmation");
          break;
        case "confirm": {
          const a = p.appointment ?? { date: b.preferred_date, slot: b.preferred_slot };
          await setAppointment(a.date, a.slot, `Appointment set for ${fmtDay(a.date)}, ${SLOTS[a.slot as SlotId]}`);
          const h = await setStatus("confirmed", "Booking confirmed");
          if (p.technicianId) await assignTechnicianTo(c, b, p.technicianId, staff);
          if (order) {
            await c.query(`update orders set installation_status = $2, updated_at = now() where id = $1 and installation_status in ('to_schedule','scheduled')`, [order.id, b.technician_id ? "technician_assigned" : "scheduled"]);
            if (["confirmed", "processing", "delivered", "ready_for_dispatch"].includes(order.status)) {
              await c.query(`update orders set status = 'installation_scheduled', updated_at = now() where id = $1`, [order.id]);
              await orderHistory(c, order.id, { field: "order", from: order.status, to: "installation_scheduled", action: `Installation booked (${b.reference})`, customerMessage: "Your installation is booked." }, staff);
            }
          }
          if (h) await email("booking_confirmed", h);
          break;
        }
        case "assign_technician":
          if (!p.technicianId) throw bad("Choose a technician.");
          await assignTechnicianTo(c, b, p.technicianId, staff);
          if (order) await c.query(`update orders set installation_status = 'technician_assigned', updated_at = now() where id = $1 and installation_status = 'scheduled'`, [order.id]);
          break;
        case "reschedule": {
          if (!p.appointment) throw bad("Choose the new date and time.");
          const was = b.confirmed_date ? `${fmtDay(b.confirmed_date)}, ${SLOTS[b.confirmed_slot as SlotId]}` : null;
          await setAppointment(p.appointment.date, p.appointment.slot, `Rescheduled to ${fmtDay(p.appointment.date)}, ${SLOTS[p.appointment.slot]}${p.reason ? `: ${p.reason}` : ""}`);
          if (p.technicianId && p.technicianId !== b.technician_id) await c.query(`update bookings set technician_id = null where id = $1`, [b.id]).then(() => { b.technician_id = null; });
          const h = (await setStatus("rescheduled", "Booking rescheduled")) ??
            (await bookingHistory(c, b.id, { field: "event", action: "Rescheduled again", customerMessage: bookingCustomerText.rescheduled }, staff));
          if (p.technicianId) await assignTechnicianTo(c, b, p.technicianId, staff);
          await email("booking_rescheduled", h, { reason: p.reason ? `New time${was ? ` (was ${was})` : ""}. ${p.reason}` : was ? `Your appointment was moved from ${was}.` : undefined });
          break;
        }
        case "start":
          await setStatus("in_progress", "Installation started");
          if (order) await c.query(`update orders set installation_status = 'in_progress', updated_at = now() where id = $1 and installation_status <> 'completed'`, [order.id]);
          break;
        case "complete":
          await completeInstallation(c, { order: order ?? null, booking: b }, staff);
          break;
        case "cancel": {
          if (!p.reason) throw bad("Give a reason for cancelling.");
          const h = await setStatus("cancelled", `Booking cancelled: ${p.reason}`);
          if (order && order.installation_status !== "completed" && !["cancelled", "completed", "returned"].includes(order.status)) {
            await c.query(`update orders set installation_status = 'to_schedule', updated_at = now() where id = $1`, [order.id]);
            await orderHistory(c, order.id, { field: "installation", from: order.installation_status, to: "to_schedule", action: `Installation booking ${b.reference} cancelled; to be rescheduled` }, staff);
          }
          if (h) await email("booking_cancelled", h, { reason: p.reason });
          break;
        }
        case "no_show":
          await setStatus("no_show", `Customer not available${p.note ? `: ${p.note}` : ""}`);
          break;
        case "add_note":
          if (!p.note) throw bad("Write a note.");
          await c.query(`insert into internal_notes (entity_type, entity_id, body, staff_id, staff_name) values ('booking',$1,$2,$3,$4)`, [b.id, p.note, staff.id, staff.name]);
          break;
        case "resend_confirmation": {
          const orig = await one<Row>(c, `select id from email_notifications where booking_id = $1 and audience = 'customer' and category in ('booking_received','booking_confirmed') order by created_at desc limit 1`, [b.id]);
          if (!orig) throw conflict("No confirmation email found for this booking.");
          await resendWithin(c, orig.id, staff);
          break;
        }
      }
      await activity(c, staff, `booking.${action}`, { type: "booking", id: b.id, ref: b.reference }, { reason: p.reason, appointment: p.appointment });
    });
  } catch (e) {
    throw technicianClash(e) ?? e;
  }
}

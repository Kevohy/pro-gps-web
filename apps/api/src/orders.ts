import type pg from "pg";
import { one, pool, q, tx } from "./db.ts";
import {
  bookingCustomerText, canOrder, orderActionsFor, orderCustomerText, orderLabel, paymentLabel,
  type OrderAction, type OrderState, type OrderStatus, type PaymentStatus, type Role,
} from "./domain.ts";
import { enqueue, bookingPayload, queueNewOrderEmails, queueOrderCustomerEmail } from "./email/outbox.ts";
import { activity, adminNotify, bookingHistory, customerFor, orderHistory, type Actor } from "./records.ts";
import { applyPayment } from "./payments.ts";
import { priceCart, returnStock, takeStock } from "./pricing.ts";
import { bad, conflict, forbidden, HttpError, ksh, nairobiYear, notFound, sha256, stableHash, token } from "./util.ts";
import type { ActionPayload, OrderInput } from "./validate.ts";

/* ====================================================================== */
/* Create                                                                  */
/* ====================================================================== */

const ORDERS_PER_CUSTOMER_HOUR = 10;

export type Created = { id: string; reference: string; replay: boolean; confirmationToken: string | null };

const isUnique = (e: unknown, constraint?: string) =>
  (e as { code?: string }).code === "23505" && (!constraint || (e as { constraint?: string }).constraint === constraint);

/**
 * Saves an order, its items, its first history entry, an admin notification and
 * the two email jobs in ONE transaction. Either everything is saved or nothing is.
 * The same idempotency key always returns the same order and never makes a second one.
 */
export async function createOrder(input: OrderInput, ip: string): Promise<Created> {
  // The shown total and the bot-check token are not part of "what was ordered".
  const { idempotencyKey, expectedTotal, turnstileToken: _t, ...rest } = input;
  const requestHash = stableHash(rest);

  const replay = async (): Promise<Created | null> => {
    const ex = await one<{ id: string; reference: string; request_hash: string }>(pool, `select id, reference, request_hash from orders where idempotency_key = $1`, [idempotencyKey]);
    if (!ex) return null;
    if (ex.request_hash !== requestHash) throw conflict("This order was already submitted with different details. Refresh the page and try again.", "idempotency_mismatch");
    return { id: ex.id, reference: ex.reference, replay: true, confirmationToken: null };
  };

  const existing = await replay();
  if (existing) return existing;

  try {
    return await tx(async (c) => {
      // A few orders per customer per hour is plenty; more looks like abuse.
      const recent = await one<{ n: number }>(c, `select count(*)::int as n from orders where customer_email = $1 and created_at > now() - interval '1 hour'`, [input.customer.email]);
      if (recent!.n >= ORDERS_PER_CUSTOMER_HOUR) throw new HttpError(429, "rate_limited", "You have placed several orders in the last hour. Please call us if you need more.");

      const customerId = await customerFor(c, { name: input.customer.name, email: input.customer.email, phone: input.customer.phone, county: input.address.county, town: input.address.town });
      // Prices, promo code and stock come from the database, never from the browser.
      const priced = await priceCart(c, input.items, input.couponCode, { lock: true, customerId });
      const { lines, subtotal, deliveryFee, installationFee, discount, total } = priced;
      if (expectedTotal !== undefined && expectedTotal !== total) {
        // Prices changed (or the page was edited): save nothing and show the real total.
        throw new HttpError(409, "price_changed", `The total is now ${ksh(total)}. Please check your order and confirm.`, {
          total, subtotal, discount, lines: lines.map((l) => ({ slug: l.slug, optionId: l.optionId, name: l.name, qty: l.qty, unitPrice: l.unit, lineTotal: l.total })),
        });
      }
      await takeStock(c, lines);
      const installRequired = input.install !== "none";
      const deliveryMethod = input.fulfilment === "collection" ? "collection" : input.install === "technician" ? "technician_visit" : "delivery";

      const reference = (await one<{ r: string }>(c, `select next_reference('ORD', $1) as r`, [nairobiYear()]))!.r;
      const confirmationToken = token();

      const order = (await one<{ id: string }>(
        c,
        `insert into orders (reference, idempotency_key, request_hash, customer_id, customer_name, customer_email, customer_phone,
           county, town, location, payment_method, fulfilment, delivery_method, delivery_status, install_choice, install_required,
           installation_status, subtotal, delivery_fee, installation_fee, discount, total, customer_notes,
           confirmation_token_hash, confirmation_expires_at, coupon_code)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24, now() + interval '7 days', $25)
         returning id`,
        [reference, idempotencyKey, requestHash, customerId, input.customer.name, input.customer.email, input.customer.phone,
          input.address.county, input.address.town, input.address.location, input.payment, input.fulfilment, deliveryMethod,
          deliveryMethod === "technician_visit" ? "not_required" : "not_started", input.install, installRequired,
          installRequired ? "to_schedule" : "not_required", subtotal, deliveryFee, installationFee, discount, total, input.notes ?? null,
          sha256(confirmationToken), priced.coupon?.code ?? null],
      ))!;

      if (priced.coupon) {
        await c.query(`update coupons set uses = uses + 1 where code = $1`, [priced.coupon.code]);
        await c.query(`insert into coupon_redemptions (coupon_code, order_id, customer_id, amount) values ($1,$2,$3,$4)`, [priced.coupon.code, order.id, customerId, discount]);
      }

      for (const l of lines)
        await c.query(
          `insert into order_items (order_id, product_slug, option_id, name, sku, option_label, qty, unit_price, line_total) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [order.id, l.slug, l.optionId, l.name, l.sku, l.optionLabel, l.qty, l.unit, l.total],
        );

      const customerActor: Actor = { type: "customer", name: input.customer.name, ip };
      await orderHistory(c, order.id, { field: "order", to: "received", action: "Order placed on the website", customerMessage: orderCustomerText.received }, customerActor);
      await orderHistory(c, order.id, { field: "payment", to: "unpaid", action: `Payment: ${paymentLabel.unpaid} (${input.payment})` }, customerActor);
      const jobs = await queueNewOrderEmails(c, order.id);
      await orderHistory(c, order.id, { field: "event", action: "Confirmation emails queued (customer and administrator)" }, { type: "system", name: "System" });
      await adminNotify(c, {
        type: "new_order",
        title: "New Order Received",
        lines: [reference, `${input.customer.name} · ${ksh(total)}`, lines.map((l) => `${l.qty} × ${l.name}`).join(", ")],
        href: `/admin/orders/${order.id}`,
        orderId: order.id,
        dedupeKey: `new_order:${order.id}`,
      });
      await activity(c, customerActor, "order.created", { type: "order", id: order.id, ref: reference }, { total, discount, coupon: priced.coupon?.code ?? null, items: lines.length, emailJobs: jobs });
      return { id: order.id, reference, replay: false, confirmationToken };
    });
  } catch (e) {
    // Two identical requests at the same moment: the second one returns the first order.
    if (isUnique(e, "orders_idempotency_key_key")) {
      const r = await replay();
      if (r) return r;
    }
    throw e;
  }
}

/* ====================================================================== */
/* Views                                                                   */
/* ====================================================================== */

type Row = Record<string, any>;

export async function orderRows(db: pg.Pool | pg.PoolClient, where = "true", values: unknown[] = [], limit = 1000) {
  const orders = await q<Row>(db, `select o.*, b.id as booking_id, b.reference as booking_reference, b.confirmed_date, b.confirmed_slot, b.technician_id, b.status as booking_status
       from orders o
       left join lateral (select * from bookings where order_id = o.id and status not in ('cancelled','no_show') order by created_at desc limit 1) b on true
      where ${where} order by o.created_at desc limit ${Number(limit)}`, values);
  if (!orders.length) return [];
  const ids = orders.map((o) => o.id);
  const items = await q<Row>(db, `select * from order_items where order_id = any($1) order by name`, [ids]);
  const history = await q<Row>(db, `select * from order_status_history where order_id = any($1) order by id`, [ids]);
  return orders.map((o) => ({ o, items: items.filter((i) => i.order_id === o.id), history: history.filter((h) => h.order_id === o.id) }));
}

const historyKind = (field: string) => (field === "payment" ? "payment" : field === "installation" ? "installation" : field === "event" ? "system" : "status");

function stateOf(o: Row): OrderState {
  return {
    status: o.status, payment_status: o.payment_status, delivery_method: o.delivery_method, install_required: o.install_required,
    installation_status: o.installation_status, amount_paid: o.amount_paid, amount_refunded: o.amount_refunded, total: o.total,
  };
}

/** Full staff view of an order (includes internal notes and email history). */
export function adminOrder(r: { o: Row; items: Row[]; history: Row[] }, extra: { notes: Row[]; payments: Row[]; emails: Row[] }, role: Role) {
  const o = r.o;
  const events = [
    ...r.history.map((h) => ({
      id: `h${h.id}`, at: h.created_at, action: h.action, by: h.actor_name, kind: historyKind(h.field),
      from: h.from_status ?? undefined, to: h.to_status ?? undefined, customerText: h.customer_message ?? undefined,
    })),
    ...extra.notes.map((n) => ({ id: `n${n.id}`, at: n.created_at, action: "Internal note", by: n.staff_name, kind: "note", note: n.body, internal: true })),
  ].sort((a, b) => +new Date(a.at) - +new Date(b.at));
  return {
    id: o.id,
    number: o.reference,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    source: o.source,
    customerId: o.customer_id,
    customer: { name: o.customer_name, phone: o.customer_phone, email: o.customer_email },
    address: { county: o.county, town: o.town, location: o.location },
    items: r.items.map((i) => ({ slug: i.product_slug, name: i.name, sku: i.sku, packageLabel: i.option_label ?? undefined, qty: i.qty, unitPrice: i.unit_price, lineTotal: i.line_total })),
    subtotal: o.subtotal, deliveryFee: o.delivery_fee, installationFee: o.installation_fee, discount: o.discount, total: o.total,
    status: o.status,
    payment: {
      method: o.payment_method, status: o.payment_status, amountPaid: o.amount_paid, amountRefunded: o.amount_refunded,
      records: extra.payments.map((p) => ({ id: p.id, kind: p.kind, amount: p.amount, reference: p.evidence_reference, at: p.created_at, by: p.staff_name ?? (p.source === "mpesa" ? "M-PESA (verified)" : "System"), note: p.note ?? undefined })),
    },
    delivery: { method: o.delivery_method, status: o.delivery_status },
    installation: {
      status: o.installation_status, required: o.install_required, choice: o.install_choice,
      bookingId: o.booking_id ?? undefined, bookingNumber: o.booking_reference ?? undefined,
      confirmed: o.confirmed_date ? { date: o.confirmed_date, slot: o.confirmed_slot } : undefined,
      technicianId: o.technician_id ?? undefined,
      location: `${o.location}, ${o.town}, ${o.county}`,
    },
    assignedTo: o.assigned_staff_id ?? undefined,
    notes: o.customer_notes ?? undefined,
    history: events,
    emails: extra.emails.map(emailSummary),
    actions: orderActionsFor(stateOf(o)).filter((a) => canOrder(role, a)),
  };
}

export const emailSummary = (e: Row) => ({
  id: e.id, category: e.category, audience: e.audience, recipient: e.recipient, subject: e.subject, status: e.status,
  attempts: e.attempts, lastError: e.last_error_code ?? undefined, providerId: e.provider_message_id ?? undefined,
  createdAt: e.created_at, updatedAt: e.updated_at, acceptedAt: e.accepted_at ?? undefined, deliveredAt: e.delivered_at ?? undefined,
  nextAttemptAt: e.status === "retrying" ? e.next_attempt_at : undefined, orderId: e.order_id ?? undefined, bookingId: e.booking_id ?? undefined,
  resendOf: e.resend_of ?? undefined,
});

export async function adminOrders(db: pg.Pool | pg.PoolClient, role: Role, where = "true", values: unknown[] = []) {
  const rows = await orderRows(db, where, values);
  if (!rows.length) return [];
  const ids = rows.map((r) => r.o.id);
  const notes = await q<Row>(db, `select * from internal_notes where entity_type = 'order' and entity_id = any($1) order by id`, [ids]);
  const payments = await q<Row>(db, `select p.*, s.name as staff_name from payments p left join staff_users s on s.id = p.recorded_by where order_id = any($1) order by p.created_at`, [ids]);
  const emails = await q<Row>(db, `select * from email_notifications where order_id = any($1) order by created_at`, [ids]);
  return rows.map((r) =>
    adminOrder(r, {
      notes: notes.filter((n) => n.entity_id === r.o.id),
      payments: payments.filter((p) => p.order_id === r.o.id),
      emails: emails.filter((e) => e.order_id === r.o.id),
    }, role),
  );
}

/** What the customer sees: no internal notes, no staff names, no email history. */
export async function customerOrder(db: pg.Pool | pg.PoolClient, orderId: string) {
  const [r] = await orderRows(db, "o.id = $1", [orderId]);
  if (!r) return null;
  const o = r.o;
  const timeline = r.history
    .filter((h) => h.customer_message)
    .map((h) => ({ at: h.created_at, status: h.field === "order" ? h.to_status : null, label: h.field === "order" && h.to_status ? orderLabel[h.to_status as OrderStatus] : h.action, message: h.customer_message }));
  const tech = o.technician_id ? await one<{ name: string }>(db, `select name from staff_users where id = $1`, [o.technician_id]) : undefined;
  return {
    reference: o.reference,
    createdAt: o.created_at,
    status: o.status,
    statusLabel: orderLabel[o.status as OrderStatus],
    customer: { name: o.customer_name, email: o.customer_email, phone: o.customer_phone },
    address: { county: o.county, town: o.town, location: o.location },
    items: r.items.map((i) => ({ slug: i.product_slug, name: i.name, option: i.option_label ?? undefined, qty: i.qty, unitPrice: i.unit_price, lineTotal: i.line_total })),
    subtotal: o.subtotal, deliveryFee: o.delivery_fee, installationFee: o.installation_fee, discount: o.discount, total: o.total,
    payment: { method: o.payment_method, status: o.payment_status, statusLabel: paymentLabel[o.payment_status as PaymentStatus], amountPaid: o.amount_paid - o.amount_refunded },
    delivery: { method: o.delivery_method, status: o.delivery_status },
    installation: {
      required: o.install_required, status: o.installation_status, choice: o.install_choice,
      bookingReference: o.booking_reference ?? undefined,
      appointment: o.confirmed_date ? { date: o.confirmed_date, slot: o.confirmed_slot } : undefined,
      technician: tech ? tech.name.split(" ")[0] : undefined,
    },
    notes: o.customer_notes ?? undefined,
    timeline,
    canRequestCancel: ["received", "awaiting_confirmation", "confirmed"].includes(o.status),
  };
}

/* ====================================================================== */
/* Staff actions                                                           */
/* ====================================================================== */

const SLOT_LABEL: Record<string, string> = { morning: "8:00 am – 11:00 am", midday: "11:00 am – 2:00 pm", afternoon: "2:00 pm – 5:00 pm" };

async function setOrderStatus(c: pg.PoolClient, o: Row, to: OrderStatus, action: string, actor: Actor, customerMessage: string | null = orderCustomerText[to]) {
  if (o.status === to) return null;
  await c.query(`update orders set status = $2, updated_at = now() where id = $1`, [o.id, to]);
  const id = await orderHistory(c, o.id, { field: "order", from: o.status, to, action, customerMessage }, actor);
  o.status = to;
  return id;
}

async function setField(c: pg.PoolClient, o: Row, column: "delivery_status" | "installation_status" | "payment_status", field: "delivery" | "installation" | "payment", to: string, action: string, actor: Actor, customerMessage: string | null = null) {
  if (o[column] === to) return null;
  await c.query(`update orders set ${column} = $2, updated_at = now() where id = $1`, [o.id, to]);
  const id = await orderHistory(c, o.id, { field, from: o[column], to, action, customerMessage }, actor);
  o[column] = to;
  return id;
}

/** Turns a unique-index clash on technician appointments into a clear message. */
export function technicianClash(e: unknown) {
  return isUnique(e, "bookings_technician_slot") ? conflict("That technician already has an appointment in this slot. Choose another technician or time.", "technician_busy") : null;
}

async function requireTechnician(c: pg.PoolClient, id: string) {
  const t = await one<Row>(c, `select id, name from staff_users where id = $1 and active and role = 'technician'`, [id]);
  if (!t) throw bad("Choose an active technician.");
  return t;
}

export async function orderAction(staff: Actor & { id: string; role: Role }, orderId: string, action: OrderAction, p: ActionPayload) {
  if (!canOrder(staff.role, action)) throw forbidden();
  try {
    await tx(async (c) => {
      const o = await one<Row>(c, `select * from orders where id = $1 for update`, [orderId]);
      if (!o) throw notFound("Order not found");
      // Technicians work only on orders whose installation is assigned to them.
      if (staff.role === "technician") {
        const mine = await one(c, `select 1 from bookings where order_id = $1 and technician_id = $2 and status not in ('cancelled','no_show')`, [o.id, staff.id]);
        if (!mine) throw forbidden("Only the technician assigned to this installation can update it.");
      }
      if (!orderActionsFor(stateOf(o)).includes(action)) throw conflict("This action is not available for the order's current status. Refresh to see the latest.", "invalid_transition");
      const ref = o.reference;
      let emailKey: number | null = null;

      switch (action) {
        case "mark_awaiting":
          await setOrderStatus(c, o, "awaiting_confirmation", "Marked as awaiting confirmation", staff);
          break;
        case "confirm":
          emailKey = await setOrderStatus(c, o, "confirmed", "Order confirmed", staff);
          if (emailKey) await queueOrderCustomerEmail(c, o.id, "order_confirmed", emailKey, {}, staff.name);
          break;
        case "process":
          await setOrderStatus(c, o, "processing", "Order processing started", staff);
          break;
        case "ready":
          await setOrderStatus(c, o, "ready_for_dispatch", o.delivery_method === "collection" ? "Ready for collection" : "Ready for dispatch", staff,
            o.delivery_method === "collection" ? "Your order is ready to collect." : orderCustomerText.ready_for_dispatch);
          await setField(c, o, "delivery_status", "delivery", "ready", "Delivery: ready", staff);
          break;
        case "dispatch":
          emailKey = await setOrderStatus(c, o, "dispatched", "Order dispatched", staff);
          await setField(c, o, "delivery_status", "delivery", "dispatched", "Delivery: dispatched", staff);
          if (emailKey) await queueOrderCustomerEmail(c, o.id, "order_dispatched", emailKey, {}, staff.name);
          break;
        case "deliver": {
          const collected = o.delivery_method === "collection";
          emailKey = await setOrderStatus(c, o, "delivered", collected ? "Order collected" : "Order delivered", staff, collected ? "You collected your order." : orderCustomerText.delivered);
          await setField(c, o, "delivery_status", "delivery", collected ? "collected" : "delivered", collected ? "Delivery: collected" : "Delivery: delivered", staff);
          if (emailKey) await queueOrderCustomerEmail(c, o.id, "order_delivered", emailKey, {}, staff.name);
          break;
        }
        case "schedule_installation": {
          if (!p.appointment) throw bad("Choose the installation date and time.");
          const tech = p.technicianId ? await requireTechnician(c, p.technicianId) : null;
          const year = Number(p.appointment.date.slice(0, 4));
          const status = tech ? "technician_assigned" : "confirmed";
          const v = p.vehicle;
          const first = (await one<Row>(c, `select product_slug, name from order_items where order_id = $1 order by line_total desc limit 1`, [o.id]))!;
          const bref = (await one<{ r: string }>(c, `select next_reference('BKG', $1) as r`, [year]))!.r;
          const b = (await one<{ id: string }>(
            c,
            `insert into bookings (reference, customer_id, customer_name, customer_email, customer_phone, order_id, service, service_label,
               vehicle_type, vehicle_make, vehicle_model, vehicle_year, vehicle_reg, county, town, location, place,
               preferred_date, preferred_slot, confirmed_date, confirmed_slot, technician_id, status)
             values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'other',$17,$18,$17,$18,$19,$20) returning id`,
            [bref, o.customer_id, o.customer_name, o.customer_email, o.customer_phone, o.id, first.product_slug, `Installation of ${first.name}`,
              v?.type ?? "To be confirmed", v?.make ?? "To be confirmed", v?.model ?? "To be confirmed", v?.year ?? null, v?.reg ?? null,
              o.county, o.town, o.location, p.appointment.date, p.appointment.slot, tech?.id ?? null, status],
          ))!;
          const apptText = `${p.appointment.date}, ${SLOT_LABEL[p.appointment.slot]}`;
          await bookingHistory(c, b.id, { field: "booking", to: status, action: `Booking created from order ${ref} and confirmed`, customerMessage: bookingCustomerText[status] }, staff);
          if (tech) await bookingHistory(c, b.id, { field: "technician", to: tech.name, action: `Technician assigned: ${tech.name}` }, staff);
          await setField(c, o, "installation_status", "installation", tech ? "technician_assigned" : "scheduled", `Installation booked for ${apptText} (${bref})`, staff);
          const h = await setOrderStatus(c, o, "installation_scheduled", "Installation scheduled", staff);
          const pl = await bookingPayload(c, b.id);
          await enqueue(c, { dedupeKey: `booking:${b.id}:booking_confirmed:${h ?? "created"}`, category: "booking_confirmed", audience: "customer", recipient: pl.customerEmail, orderId: o.id, bookingId: b.id, payload: pl, createdBy: staff.name });
          await activity(c, staff, "booking.created_from_order", { type: "booking", id: b.id, ref: bref }, { order: ref });
          break;
        }
        case "assign_technician": {
          if (!p.technicianId) throw bad("Choose a technician.");
          const b = await one<Row>(c, `select * from bookings where order_id = $1 and status in ('confirmed','technician_assigned','rescheduled') order by created_at desc limit 1 for update`, [o.id]);
          if (!b) throw conflict("This order has no active installation booking. Schedule the installation first.");
          await assignTechnicianTo(c, b, p.technicianId, staff);
          await setField(c, o, "installation_status", "installation", "technician_assigned", "Technician assigned", staff);
          break;
        }
        case "complete_installation": {
          const b = await one<Row>(c, `select * from bookings where order_id = $1 and status not in ('cancelled','no_show','completed') order by created_at desc limit 1 for update`, [o.id]);
          await completeInstallation(c, { order: o, booking: b ?? null }, staff);
          break;
        }
        case "complete": {
          // A part-paid order is never closed as if it were paid.
          const owed = o.total - (o.amount_paid - o.amount_refunded);
          if (owed > 0) throw conflict(`${ksh(owed)} is still owed on this order. Record the verified payment before completing it.`, "payment_outstanding");
          await setOrderStatus(c, o, "completed", "Order completed", staff);
          break;
        }
        case "cancel": {
          if (!p.reason) throw bad("Give a reason for cancelling.");
          emailKey = await setOrderStatus(c, o, "cancelled", `Order cancelled: ${p.reason}`, staff);
          await returnStock(c, o.id);
          const released = await c.query(`update coupon_redemptions set released_at = now() where order_id = $1 and released_at is null returning coupon_code`, [o.id]);
          for (const r of released.rows) await c.query(`update coupons set uses = greatest(uses - 1, 0) where code = $1`, [r.coupon_code]);
          const bs = await q<Row>(c, `select * from bookings where order_id = $1 and status not in ('completed','cancelled','no_show') for update`, [o.id]);
          for (const b of bs) {
            await c.query(`update bookings set status = 'cancelled', updated_at = now() where id = $1`, [b.id]);
            await bookingHistory(c, b.id, { field: "booking", from: b.status, to: "cancelled", action: `Cancelled with order ${ref}`, customerMessage: bookingCustomerText.cancelled }, staff);
          }
          if (o.install_required && o.installation_status !== "completed") await setField(c, o, "installation_status", "installation", "not_required", "Installation cancelled with the order", staff);
          if (emailKey) await queueOrderCustomerEmail(c, o.id, "order_cancelled", emailKey, { reason: p.reason }, staff.name);
          break;
        }
        case "return":
          await setOrderStatus(c, o, "returned", `Order returned${p.reason ? `: ${p.reason}` : ""}`, staff);
          break;
        case "record_payment": {
          if (!p.amount || !p.reference) throw bad("Enter the amount and the payment reference you checked (for example the M-PESA code).");
          await applyPayment(c, o, { amount: p.amount, reference: p.reference, source: "staff", method: o.payment_method, staff, note: p.note ?? null, allowOverpay: false });
          break;
        }
        case "mark_payment_pending":
          await setField(c, o, "payment_status", "payment", "pending", `Payment marked pending${p.note ? `: ${p.note}` : ""}`, staff, "We are checking your payment.");
          break;
        case "payment_failed":
          await setField(c, o, "payment_status", "payment", "failed", `Payment marked failed${p.reason ? `: ${p.reason}` : ""}`, staff, "We could not confirm your payment. Our team will contact you.");
          break;
        case "refund": {
          if (!p.amount || !p.reference || !p.reason) throw bad("Enter the refund amount, the refund reference and a reason.");
          const refundable = o.amount_paid - o.amount_refunded;
          if (p.amount > refundable) throw bad(`You can refund at most ${ksh(refundable)}.`);
          await c.query(`insert into payments (order_id, kind, method, amount, evidence_reference, note, recorded_by) values ($1,'refund',$2,$3,$4,$5,$6)`,
            [o.id, o.payment_method, p.amount, p.reference, p.reason, staff.id]);
          const refunded = o.amount_refunded + p.amount;
          const to: PaymentStatus = refunded >= o.amount_paid ? "refunded" : "partially_refunded";
          await c.query(`update orders set amount_refunded = $2, payment_status = $3, updated_at = now() where id = $1`, [o.id, refunded, to]);
          const h = await orderHistory(c, o.id, { field: "payment", from: o.payment_status, to, action: `Refund of ${ksh(p.amount)} processed (ref ${p.reference}): ${p.reason}`, customerMessage: `We refunded ${ksh(p.amount)}.` }, staff);
          o.payment_status = to;
          await queueOrderCustomerEmail(c, o.id, "refund_processed", h, { amount: p.amount }, staff.name);
          break;
        }
        case "assign_staff": {
          const target = p.staffId ? await one<Row>(c, `select id, name from staff_users where id = $1 and active`, [p.staffId]) : null;
          if (p.staffId && !target) throw bad("Choose an active staff member.");
          await c.query(`update orders set assigned_staff_id = $2, updated_at = now() where id = $1`, [o.id, target?.id ?? null]);
          await orderHistory(c, o.id, { field: "event", action: target ? `Assigned to ${target.name}` : "Unassigned" }, staff);
          break;
        }
        case "send_update": {
          if (!p.customerMessage || p.customerMessage.length < 5) throw bad("Write the message for the customer.");
          const h = await orderHistory(c, o.id, { field: "event", action: "Update sent to customer", customerMessage: p.customerMessage }, staff);
          await queueOrderCustomerEmail(c, o.id, "order_update", h, { message: p.customerMessage }, staff.name);
          break;
        }
        case "add_note":
          if (!p.note) throw bad("Write a note.");
          await c.query(`insert into internal_notes (entity_type, entity_id, body, staff_id, staff_name) values ('order',$1,$2,$3,$4)`, [o.id, p.note, staff.id, staff.name]);
          break;
        case "resend_confirmation": {
          const orig = await one<Row>(c, `select id from email_notifications where order_id = $1 and category = 'order_received' order by created_at limit 1`, [o.id]);
          if (!orig) throw conflict("No confirmation email found for this order.");
          await resendWithin(c, orig.id, staff);
          break;
        }
      }
      await activity(c, staff, `order.${action}`, { type: "order", id: o.id, ref }, { reason: p.reason, amount: p.amount, reference: p.reference });
    });
  } catch (e) {
    throw technicianClash(e) ?? (isUnique(e, "payments_evidence_key") ? conflict("This payment reference has already been recorded.", "duplicate_payment") : e);
  }
}

/* ---------------- Shared with bookings ---------------- */

export async function assignTechnicianTo(c: pg.PoolClient, b: Row, technicianId: string, staff: Actor) {
  const tech = await requireTechnician(c, technicianId);
  if (!b.confirmed_date) throw conflict("Confirm the appointment date before assigning a technician.");
  if (b.technician_id === tech.id) return null;
  await c.query(`update bookings set technician_id = $2, status = 'technician_assigned', updated_at = now() where id = $1`, [b.id, tech.id]);
  await bookingHistory(c, b.id, { field: "technician", from: null, to: tech.name, action: `Technician assigned: ${tech.name}` }, staff);
  const h = await bookingHistory(c, b.id, { field: "booking", from: b.status, to: "technician_assigned", action: "Technician assigned", customerMessage: bookingCustomerText.technician_assigned }, staff);
  b.technician_id = tech.id;
  b.status = "technician_assigned";
  const pl = await bookingPayload(c, b.id);
  await enqueue(c, { dedupeKey: `booking:${b.id}:technician_assigned:${h}`, category: "technician_assigned", audience: "customer", recipient: pl.customerEmail, orderId: b.order_id, bookingId: b.id, payload: pl, createdBy: staff.name });
  return h;
}

/** Completes the installation on the booking and its order together, with one customer email. */
export async function completeInstallation(c: pg.PoolClient, x: { order: Row | null; booking: Row | null }, staff: Actor) {
  let key: number | null = null;
  if (x.booking && x.booking.status !== "completed") {
    await c.query(`update bookings set status = 'completed', updated_at = now() where id = $1`, [x.booking.id]);
    key = await bookingHistory(c, x.booking.id, { field: "booking", from: x.booking.status, to: "completed", action: "Installation completed", customerMessage: bookingCustomerText.completed }, staff);
  }
  if (x.order) {
    await setField(c, x.order, "installation_status", "installation", "completed", "Installation completed", staff);
    const h = await setOrderStatus(c, x.order, "installation_completed", "Installation completed", staff);
    key ??= h;
  }
  if (key == null) return;
  if (x.booking) {
    const pl = await bookingPayload(c, x.booking.id);
    await enqueue(c, { dedupeKey: `booking:${x.booking.id}:installation_completed:once`, category: "installation_completed", audience: "customer", recipient: pl.customerEmail, orderId: x.order?.id ?? x.booking.order_id, bookingId: x.booking.id, payload: pl, createdBy: staff.name });
  } else if (x.order) {
    await queueOrderCustomerEmail(c, x.order.id, "installation_completed", "once", {}, staff.name);
  }
}

/** Queues a fresh copy of an email. The original stays in the history unchanged. */
export async function resendWithin(c: pg.PoolClient, notificationId: string, staff: Actor) {
  const e = await one<Row>(c, `select * from email_notifications where id = $1`, [notificationId]);
  if (!e) throw notFound("Email not found");
  if (e.category === "tracking_code") throw conflict("Tracking codes cannot be resent. The customer can ask for a new code.");
  if (["queued", "processing", "retrying"].includes(e.status)) throw conflict("This email is still waiting to be sent.");
  const id = await enqueue(c, {
    dedupeKey: `resend:${e.id}:${token(8)}`,
    category: e.category, audience: e.audience, recipient: e.recipient, orderId: e.order_id, bookingId: e.booking_id,
    payload: e.payload, createdBy: staff.name, resendOf: e.id,
  });
  await c.query(`insert into email_delivery_events (notification_id, event, detail) values ($1,'resend',$2)`, [e.id, `Resent by ${staff.name}`]);
  if (e.order_id) await orderHistory(c, e.order_id, { field: "event", action: `Email resent: ${e.subject}` }, staff);
  if (e.booking_id) await bookingHistory(c, e.booking_id, { field: "event", action: `Email resent: ${e.subject}` }, staff);
  await activity(c, staff, "email.resend", { type: "email", id: e.id }, { category: e.category, audience: e.audience, newJob: id });
  return id;
}

export async function resendEmail(staff: Actor, notificationId: string) {
  return tx((c) => resendWithin(c, notificationId, staff));
}

/** Customer asks to cancel from the tracking page: recorded for staff, never applied automatically. */
export async function customerCancelRequest(orderId: string, reason: string, ip: string) {
  return tx(async (c) => {
    const o = await one<Row>(c, `select * from orders where id = $1 for update`, [orderId]);
    if (!o) throw notFound();
    if (!["received", "awaiting_confirmation", "confirmed"].includes(o.status)) throw conflict("This order can no longer be cancelled online. Please contact us.");
    const recent = await one(c, `select 1 from order_status_history where order_id = $1 and action like 'Customer asked to cancel%' and created_at > now() - interval '1 day'`, [o.id]);
    if (recent) return;
    const actor: Actor = { type: "customer", name: o.customer_name, ip };
    await orderHistory(c, o.id, { field: "event", action: `Customer asked to cancel: ${reason}`, customerMessage: "You asked to cancel this order. Our team will contact you." }, actor);
    await adminNotify(c, { type: "order_cancelled", title: "Cancellation Request", lines: [o.reference, o.customer_name, reason], href: `/admin/orders/${o.id}`, orderId: o.id, dedupeKey: `cancel_request:${o.id}:${new Date().toISOString().slice(0, 10)}` });
    await activity(c, actor, "order.cancel_requested", { type: "order", id: o.id, ref: o.reference });
  });
}

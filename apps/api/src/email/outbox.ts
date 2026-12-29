import type pg from "pg";
import { config } from "../config.ts";
import { one, q } from "../db.ts";
import { bookingLabel, orderLabel, paymentLabel, paymentMethodLabel, SLOTS, type BookingStatus, type OrderStatus, type PaymentStatus, type SlotId } from "../domain.ts";
import { fmtDateTime, fmtDay, ksh } from "../util.ts";
import { subjectFor, type BookingPayload, type Category, type OrderPayload, type Payload } from "./templates.ts";

/*
 * Transactional outbox: email jobs are rows written in the SAME transaction as the
 * order or booking they belong to. If the transaction fails, no email exists; if it
 * succeeds, the email will be sent by the worker even if SES is down right now.
 */

export type EnqueueInput = {
  dedupeKey: string;
  category: Category;
  audience: "customer" | "admin";
  recipient: string;
  orderId?: string | null;
  bookingId?: string | null;
  payload: Payload;
  createdBy?: string;
  resendOf?: string | null;
};

/** Returns the new job id, or null when an identical job already exists (no duplicate). */
export async function enqueue(c: pg.PoolClient, j: EnqueueInput): Promise<string | null> {
  const row = await one<{ id: string }>(
    c,
    `insert into email_notifications (dedupe_key, category, audience, recipient, subject, order_id, booking_id, payload, created_by, resend_of)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict (dedupe_key) do nothing returning id`,
    [j.dedupeKey, j.category, j.audience, j.recipient.trim().toLowerCase(), subjectFor(j.category, j.payload), j.orderId ?? null, j.bookingId ?? null, JSON.stringify(j.payload), j.createdBy ?? "system", j.resendOf ?? null],
  );
  if (row) await c.query(`insert into email_delivery_events (notification_id, event, detail) values ($1,'queued',$2)`, [row.id, j.createdBy ?? "system"]);
  return row?.id ?? null;
}

const appt = (date: string | null, slot: string | null) => (date && slot ? `${fmtDay(date)}, ${SLOTS[slot as SlotId]}` : undefined);

export async function orderPayload(c: pg.PoolClient, orderId: string, extra: Partial<OrderPayload> = {}): Promise<OrderPayload> {
  const o = await one<Record<string, any>>(c, `select * from orders where id = $1`, [orderId]);
  if (!o) throw new Error("order not found");
  const items = await q<Record<string, any>>(c, `select name, option_label, qty, unit_price, line_total from order_items where order_id = $1 order by name`, [orderId]);
  const bk = await one<Record<string, any>>(c, `select confirmed_date, confirmed_slot from bookings where order_id = $1 and status not in ('cancelled','no_show') order by created_at desc limit 1`, [orderId]);
  const installText = !o.install_required
    ? "Not needed"
    : bk?.confirmed_date
      ? `Booked for ${appt(bk.confirmed_date, bk.confirmed_slot)}`
      : o.install_choice === "technician"
        ? "Technician installation. We will call you to agree the date and time."
        : "We will arrange the installation with you after your order.";
  return {
    kind: "order",
    reference: o.reference,
    customerName: o.customer_name,
    customerEmail: o.customer_email,
    customerPhone: o.customer_phone,
    createdAt: fmtDateTime(o.created_at),
    items: items.map((i) => ({ name: i.name, option: i.option_label, qty: i.qty, unitPrice: i.unit_price, lineTotal: i.line_total })),
    subtotal: o.subtotal,
    total: o.total,
    paymentStatus: paymentLabel[o.payment_status as PaymentStatus],
    paymentMethod: paymentMethodLabel[o.payment_method] ?? o.payment_method,
    deliveryText: o.delivery_method === "collection" ? "Collect from our office. We will tell you when it is ready." : o.delivery_method === "technician_visit" ? `Our technician brings it to ${o.location}, ${o.town}, ${o.county}` : `Delivery to ${o.location}, ${o.town}, ${o.county}`,
    installText,
    location: `${o.location}, ${o.town}, ${o.county}`,
    statusLabel: orderLabel[o.status as OrderStatus],
    trackUrl: `${config.siteUrl}/track-order?ref=${encodeURIComponent(o.reference)}`,
    adminUrl: `${config.adminUrl}/orders/${o.id}`,
    ...extra,
  };
}

export async function bookingPayload(c: pg.PoolClient, bookingId: string, extra: Partial<BookingPayload> = {}): Promise<BookingPayload> {
  const b = await one<Record<string, any>>(
    c,
    `select b.*, s.name as technician_name, o.reference as order_reference
       from bookings b left join staff_users s on s.id = b.technician_id left join orders o on o.id = b.order_id where b.id = $1`,
    [bookingId],
  );
  if (!b) throw new Error("booking not found");
  return {
    kind: "booking",
    reference: b.reference,
    customerName: b.customer_name,
    customerEmail: b.customer_email,
    customerPhone: b.customer_phone,
    createdAt: fmtDateTime(b.created_at),
    serviceLabel: b.service_label,
    vehicle: [b.vehicle_type, b.vehicle_make, b.vehicle_model, b.vehicle_year, b.vehicle_reg].filter(Boolean).join(" · "),
    location: `${b.location}, ${b.town}, ${b.county} (${b.place})`,
    preferred: appt(b.preferred_date, b.preferred_slot)!,
    confirmed: appt(b.confirmed_date, b.confirmed_slot),
    technicianName: b.technician_name ?? undefined,
    statusLabel: bookingLabel[b.status as BookingStatus],
    orderReference: b.order_reference ?? undefined,
    instructions: b.instructions ?? undefined,
    trackUrl: `${config.siteUrl}/track-booking?ref=${encodeURIComponent(b.reference)}`,
    adminUrl: `${config.adminUrl}/bookings?open=${b.id}`,
    ...extra,
  };
}

/** Queues one customer email for an order event. `eventKey` makes it unique (usually a history id). */
export async function queueOrderCustomerEmail(c: pg.PoolClient, orderId: string, category: Category, eventKey: string | number, extra: Partial<OrderPayload> = {}, createdBy = "system") {
  const pl = await orderPayload(c, orderId, extra);
  return enqueue(c, { dedupeKey: `order:${orderId}:${category}:${eventKey}`, category, audience: "customer", recipient: pl.customerEmail, orderId, payload: pl, createdBy });
}

export async function queueBookingCustomerEmail(c: pg.PoolClient, bookingId: string, category: Category, eventKey: string | number, extra: Partial<BookingPayload> = {}, createdBy = "system") {
  const pl = await bookingPayload(c, bookingId, extra);
  return enqueue(c, { dedupeKey: `booking:${bookingId}:${category}:${eventKey}`, category, audience: "customer", recipient: pl.customerEmail, bookingId, payload: pl, createdBy });
}

/** The two separate jobs every new order gets. */
export async function queueNewOrderEmails(c: pg.PoolClient, orderId: string) {
  const pl = await orderPayload(c, orderId);
  const customer = await enqueue(c, { dedupeKey: `order:${orderId}:order_received:initial`, category: "order_received", audience: "customer", recipient: pl.customerEmail, orderId, payload: pl });
  const admin = await enqueue(c, { dedupeKey: `order:${orderId}:admin_new_order:initial`, category: "admin_new_order", audience: "admin", recipient: adminRecipient(), orderId, payload: pl });
  return { customer, admin };
}

export async function queueNewBookingEmails(c: pg.PoolClient, bookingId: string) {
  const pl = await bookingPayload(c, bookingId);
  const customer = await enqueue(c, { dedupeKey: `booking:${bookingId}:booking_received:initial`, category: "booking_received", audience: "customer", recipient: pl.customerEmail, bookingId, payload: pl });
  const admin = await enqueue(c, { dedupeKey: `booking:${bookingId}:admin_new_booking:initial`, category: "admin_new_booking", audience: "admin", recipient: adminRecipient(), bookingId, payload: pl });
  return { customer, admin };
}

export { ksh };

/** The administrator inbox comes only from server settings. If it is missing, the job fails visibly. */
export const adminRecipient = () => config.mail.adminTo || "not-configured@invalid";

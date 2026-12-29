import { config, mailProblems } from "./config.ts";
import { one, pool, q } from "./db.ts";
import { canDo, permissionsFor, type Role } from "./domain.ts";
import { adminBookings } from "./bookings.ts";
import { adminOrders, emailSummary } from "./orders.ts";
import { activity, type Actor } from "./records.ts";
import { ADMIN_CATEGORIES, CUSTOMER_CATEGORIES, categoryLabel, render, type Category, type Payload } from "./email/templates.ts";
import type { StaffSession } from "./auth.ts";
import { bad, notFound } from "./util.ts";

type Row = Record<string, any>;

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

/** Everything the admin console shows, read straight from the database. */
/**
 * Everything the console shows, cut to the role (least privilege): technicians get
 * only the jobs assigned to them and those customers; only roles allowed to see the
 * audit log get it. The browser never decides what it may see.
 */
export async function snapshot(me: StaffSession) {
  const tech = me.role === "technician";
  const allCustomers = canDo(me.role, "view_customers");
  const [staff, orders, bookings, notifications, act] = await Promise.all([
    q<Row>(pool, `select id, name, role, active from staff_users order by name`),
    tech ? adminOrders(pool, me.role, `exists (select 1 from bookings bb where bb.order_id = o.id and bb.technician_id = $1)`, [me.id]) : adminOrders(pool, me.role),
    tech ? adminBookings(pool, me.role, `b.technician_id = $1`, [me.id]) : adminBookings(pool, me.role),
    tech ? Promise.resolve([] as Row[]) : q<Row>(pool, `select n.*, (r.staff_id is not null) as read from admin_notifications n
                    left join admin_notification_reads r on r.notification_id = n.id and r.staff_id = $1
                   order by n.created_at desc limit 200`, [me.id]),
    canDo(me.role, "view_audit") ? q<Row>(pool, `select * from activity_log order by id desc limit 300`) : Promise.resolve([] as Row[]),
  ]);
  const customerIds = [...new Set([...orders.map((o) => (o as Row).customerId), ...bookings.map((b) => (b as Row).customerId)].filter(Boolean))];
  const customers = allCustomers
    ? await q<Row>(pool, `select * from customers order by created_at desc limit 2000`)
    : await q<Row>(pool, `select * from customers where id = any($1::uuid[])`, [customerIds]);
  const custNotes = allCustomers ? await q<Row>(pool, `select * from internal_notes where entity_type = 'customer' order by id desc`) : [];
  return {
    generatedAt: new Date().toISOString(),
    me: { id: me.id, name: me.name, email: me.email, role: me.role, initials: initials(me.name), permissions: permissionsFor(me.role) },
    staff: staff.map((s) => ({ id: s.id, name: s.name, role: s.role, active: s.active, initials: initials(s.name) })),
    orders,
    bookings,
    customers: customers.map((c) => ({
      id: c.id, name: c.name, email: c.email, phone: c.phone, county: c.county ?? undefined, town: c.town ?? undefined, createdAt: c.created_at,
      notes: custNotes.filter((n) => n.entity_id === c.id).map((n) => ({ id: String(n.id), at: n.created_at, by: n.staff_name, text: n.body })),
    })),
    notifications: notifications.map((n) => ({ id: n.id, type: n.type, at: n.created_at, title: n.title, lines: n.lines, href: n.href, read: n.read })),
    activity: act.map((a) => ({ id: String(a.id), at: a.created_at, by: a.actor_name, actorType: a.actor_type, action: a.action, entityType: a.entity_type ?? undefined, entityId: a.entity_id ?? undefined, ref: a.entity_ref ?? undefined })),
  };
}

export async function markRead(staffId: string, ids: string[] | "all") {
  if (ids === "all") {
    await pool.query(`insert into admin_notification_reads (notification_id, staff_id) select id, $1 from admin_notifications on conflict do nothing`, [staffId]);
  } else {
    await pool.query(`insert into admin_notification_reads (notification_id, staff_id) select id, $1 from admin_notifications where id = any($2::uuid[]) on conflict do nothing`, [staffId, ids]);
  }
}

export async function addCustomerNote(staff: Actor & { id: string }, customerId: string, text: string) {
  const body = text.trim();
  if (body.length < 2 || body.length > 1000) throw bad("Write a note (up to 1,000 characters).");
  const c = await one(pool, `select id from customers where id = $1`, [customerId]);
  if (!c) throw notFound("Customer not found");
  await pool.query(`insert into internal_notes (entity_type, entity_id, body, staff_id, staff_name) values ('customer',$1,$2,$3,$4)`, [customerId, body, staff.id, staff.name]);
  await activity(pool, staff, "customer.note", { type: "customer", id: customerId });
}

/* ---------------- Email management ---------------- */

const STATUS_FILTERS: Record<string, string[]> = {
  all: [],
  pending: ["queued", "processing", "retrying"],
  failed: ["failed", "bounced", "complaint", "suppressed"],
  sent: ["accepted", "delivered"],
};

export async function emailList(filter: string, search: string, limit = 300) {
  const statuses = STATUS_FILTERS[filter] ?? [];
  const s = search.trim().toLowerCase().slice(0, 100);
  const rows = await q<Row>(
    pool,
    `select e.*, o.reference as order_reference, b.reference as booking_reference from email_notifications e
       left join orders o on o.id = e.order_id left join bookings b on b.id = e.booking_id
      where (cardinality($1::text[]) = 0 or e.status = any($1::text[]))
        and ($2 = '' or e.recipient like '%' || $2 || '%' or lower(e.subject) like '%' || $2 || '%' or lower(coalesce(o.reference, b.reference, '')) like '%' || $2 || '%')
      order by e.created_at desc limit $3`,
    [statuses, s, Math.min(500, limit)],
  );
  const counts = await q<{ status: string; n: number }>(pool, `select status, count(*) as n from email_notifications group by status`);
  return {
    emails: rows.map((e) => ({ ...emailSummary(e), categoryLabel: categoryLabel[e.category as Category] ?? e.category, reference: e.order_reference ?? e.booking_reference ?? undefined })),
    counts: Object.fromEntries(counts.map((c) => [c.status, c.n])),
  };
}

export async function emailEvents(id: string) {
  const e = await one<Row>(pool, `select * from email_notifications where id = $1`, [id]);
  if (!e) throw notFound("Email not found");
  const events = await q<Row>(pool, `select event, detail, smtp_code, created_at from email_delivery_events where notification_id = $1 order by id`, [id]);
  return { email: emailSummary(e), events: events.map((x) => ({ event: x.event, detail: x.detail ?? undefined, code: x.smtp_code ?? undefined, at: x.created_at })) };
}

export async function emailHealth() {
  const status = await q<{ key: string; value: Row; updated_at: string }>(pool, `select key, value, updated_at from system_status`);
  const get = (k: string) => status.find((s) => s.key === k)?.value;
  const counts = await one<Row>(pool, `select
      count(*) filter (where status in ('queued','retrying')) as pending,
      count(*) filter (where status = 'processing') as processing,
      count(*) filter (where status = 'retrying') as retrying,
      count(*) filter (where status = 'failed') as failed,
      count(*) filter (where status in ('bounced','complaint')) as bounced,
      count(*) filter (where status = 'suppressed') as suppressed,
      count(*) filter (where status = 'accepted') as accepted,
      count(*) filter (where status = 'delivered') as delivered,
      min(next_attempt_at) filter (where status in ('queued','retrying')) as oldest_pending,
      max(delivered_at) as last_delivered
    from email_notifications`);
  const staleAfterMs = Math.max(120_000, config.worker.pollMs * 4);
  const workers = status
    .filter((s) => s.key.startsWith("worker:"))
    .map((s) => ({ id: s.key.slice(7).replace(/:[^:]+$/, ""), lastTickAt: s.value.lastTickAt as string, startedAt: s.value.startedAt as string, healthy: Date.now() - Date.parse(s.value.lastTickAt) < staleAfterMs }))
    .filter((w) => Date.now() - Date.parse(w.lastTickAt) < 24 * 3600_000);
  const problems = mailProblems();
  return {
    transport: config.mail.transport,
    simulated: config.mail.transport !== "smtp",
    smtp: {
      configured: problems.length === 0,
      problems, // setting names only, never values
      host: config.mail.transport === "smtp" ? config.mail.host || null : null,
      port: 587,
      encryption: "STARTTLS required, certificate checked",
      lastOk: get("email.last_smtp_ok")?.at ?? null,
      lastError: get("email.last_smtp_error") ?? null,
    },
    sender: config.mail.fromEmail || null,
    adminInboxConfigured: !!config.mail.adminTo,
    lastAccepted: get("email.last_accepted")?.at ?? null,
    lastDelivered: counts!.last_delivered ?? null,
    deliveryEvents: {
      webhookConfigured: !!config.ses.snsTopicArn,
      configurationSet: config.mail.configurationSet ? "set" : "not set",
      lastEvent: get("ses.last_event")?.at ?? null,
    },
    queue: {
      pending: counts!.pending, processing: counts!.processing, retrying: counts!.retrying, failed: counts!.failed,
      bounced: counts!.bounced, suppressed: counts!.suppressed, accepted: counts!.accepted, delivered: counts!.delivered,
      oldestPending: counts!.oldest_pending ?? null,
    },
    workers,
    workerHealthy: workers.some((w) => w.healthy),
  };
}

/* ---------------- Template previews (synthetic sample data only) ---------------- */

function sample(category: Category): Payload {
  if (category === "tracking_code") return { kind: "code", code: "123456", reference: "PT-ORD-2026-000001", minutes: 10 };
  const site = config.siteUrl;
  const booking = category.startsWith("booking") || ["technician_assigned", "installation_reminder", "admin_new_booking"].includes(category);
  if (booking)
    return {
      kind: "booking", reference: "PT-BKG-2026-000001", customerName: "Sample Customer", customerEmail: "customer@example.com", customerPhone: "+254700000000",
      createdAt: "5 Jan 2027, 10:30 am (Nairobi time)", serviceLabel: "Standard GPS Tracker", vehicle: "Car · Toyota · Axio · 2016 · KDA 000A",
      location: "Sample Road, Westlands, Nairobi (home)", preferred: "Thursday, 7 January 2027, 8:00 am – 11:00 am",
      confirmed: category === "booking_received" || category === "admin_new_booking" ? undefined : "Thursday, 7 January 2027, 8:00 am – 11:00 am",
      technicianName: category === "technician_assigned" ? "Sample Technician" : undefined, statusLabel: "Booking Requested",
      trackUrl: `${site}/track-booking?ref=PT-BKG-2026-000001`, adminUrl: `${config.adminUrl}/bookings`, reason: category.includes("cancel") || category.includes("resched") ? "Sample reason" : undefined,
    };
  return {
    kind: "order", reference: "PT-ORD-2026-000001", customerName: "Sample Customer", customerEmail: "customer@example.com", customerPhone: "+254700000000",
    createdAt: "5 Jan 2027, 10:30 am (Nairobi time)",
    items: [{ name: "Standard GPS Tracker", qty: 1, unitPrice: 8999, lineTotal: 8999 }, { name: "Vehicle Alarm System", option: "With engine cut-off", qty: 1, unitPrice: 5500, lineTotal: 5500 }],
    subtotal: 14499, total: 14499, paymentStatus: "Unpaid", paymentMethod: "M-PESA", deliveryText: "Delivery to Sample Road, Westlands, Nairobi",
    installText: "Technician installation. We will call you to agree the date and time.", location: "Sample Road, Westlands, Nairobi", statusLabel: "Order Received",
    trackUrl: `${site}/track-order?ref=PT-ORD-2026-000001`, adminUrl: `${config.adminUrl}/orders`, amount: 8999, message: "Sample message from our team.", reason: "Sample reason",
  };
}

export function templateList() {
  return [...CUSTOMER_CATEGORIES, ...ADMIN_CATEGORIES].map((c) => {
    const m = render(c, sample(c));
    return { id: c, label: categoryLabel[c], audience: (ADMIN_CATEGORIES as readonly string[]).includes(c) ? "admin" : "customer", subject: m.subject };
  });
}

export function templatePreview(category: string) {
  const all = [...CUSTOMER_CATEGORIES, ...ADMIN_CATEGORIES] as string[];
  if (!all.includes(category)) throw notFound("Template not found");
  return render(category as Category, sample(category as Category));
}

export type { Role };

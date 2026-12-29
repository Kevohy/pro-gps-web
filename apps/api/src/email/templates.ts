import { config } from "../config.ts";

/*
 * Transactional email templates: responsive HTML (tables and inline styles, which
 * every major email app supports) plus a plain-text version of the same message.
 * Every value from a record is escaped, so nothing a customer typed can become HTML.
 */

export type Line = { name: string; option?: string | null; qty: number; unitPrice: number; lineTotal: number };

export type OrderPayload = {
  kind: "order";
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  createdAt: string; // formatted, Nairobi time
  items: Line[];
  subtotal: number;
  total: number;
  paymentStatus: string;
  paymentMethod: string;
  deliveryText: string;
  installText: string;
  location: string;
  statusLabel: string;
  trackUrl: string;
  adminUrl: string;
  /** Extra facts for status emails. */
  message?: string;
  amount?: number;
  appointment?: string;
  reason?: string;
};

export type BookingPayload = {
  kind: "booking";
  reference: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  createdAt: string;
  serviceLabel: string;
  vehicle: string;
  location: string;
  preferred: string;
  confirmed?: string;
  technicianName?: string;
  statusLabel: string;
  orderReference?: string;
  instructions?: string;
  trackUrl: string;
  adminUrl: string;
  message?: string;
  reason?: string;
};

export type CodePayload = { kind: "code"; code: string; reference: string; minutes: number };

export type Payload = OrderPayload | BookingPayload | CodePayload;

export const CUSTOMER_CATEGORIES = [
  "order_received", "order_confirmed", "payment_received", "order_dispatched", "order_delivered",
  "order_cancelled", "refund_processed", "order_update", "installation_completed",
  "booking_received", "booking_confirmed", "booking_rescheduled", "technician_assigned",
  "installation_reminder", "booking_cancelled", "tracking_code",
] as const;
export const ADMIN_CATEGORIES = ["admin_new_order", "admin_new_booking"] as const;
export type Category = (typeof CUSTOMER_CATEGORIES)[number] | (typeof ADMIN_CATEGORIES)[number];

export const categoryLabel: Record<Category, string> = {
  order_received: "Order received",
  order_confirmed: "Order confirmed",
  payment_received: "Payment received",
  order_dispatched: "Order dispatched",
  order_delivered: "Order delivered",
  order_cancelled: "Order cancelled",
  refund_processed: "Refund processed",
  order_update: "Order update",
  installation_completed: "Installation completed",
  booking_received: "Booking request received",
  booking_confirmed: "Booking confirmed",
  booking_rescheduled: "Booking rescheduled",
  technician_assigned: "Technician assigned",
  installation_reminder: "Installation reminder",
  booking_cancelled: "Booking cancelled",
  tracking_code: "Tracking code",
  admin_new_order: "New order (admin)",
  admin_new_booking: "New booking (admin)",
};

/* ---------------- Building blocks ---------------- */

const BRAND = "#f18d1d";
const NAVY = "#101a2e";
const INK = "#1f2937";
const MUTED = "#5b6474";
const LINE = "#e5e7eb";

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const ksh = (n: number) => `KSh ${Math.round(n).toLocaleString("en-KE")}`;

/** Only http(s) links on our own sites ever go into a button. */
const safeUrl = (u: string) => (/^https?:\/\/[^\s"'<>]+$/.test(u) ? u : config.siteUrl);

type Block = { html: string; text: string };

const p = (s: string): Block => ({
  html: `<p style="margin:0 0 16px;font-size:16px;line-height:1.55;color:${INK};">${esc(s)}</p>`,
  text: s,
});

const notice = (s: string): Block => ({
  html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;"><tr><td style="background:#fff4e7;border-left:4px solid ${BRAND};padding:12px 14px;font-size:15px;line-height:1.5;color:${INK};">${esc(s)}</td></tr></table>`,
  text: `>> ${s}`,
});

const facts = (rows: [string, string | undefined | null][]): Block => {
  const r = rows.filter((x): x is [string, string] => !!x[1]);
  return {
    html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border:1px solid ${LINE};border-radius:8px;border-collapse:separate;">${r
      .map(
        ([k, v], i) =>
          `<tr><td style="padding:10px 14px;font-size:14px;color:${MUTED};width:42%;vertical-align:top;${i ? `border-top:1px solid ${LINE};` : ""}">${esc(k)}</td><td style="padding:10px 14px;font-size:14px;color:${INK};font-weight:600;vertical-align:top;${i ? `border-top:1px solid ${LINE};` : ""}">${esc(v).replace(/\n/g, "<br>")}</td></tr>`,
      )
      .join("")}</table>`,
    text: r.map(([k, v]) => `${k}: ${v}`).join("\n"),
  };
};

const itemsTable = (items: Line[], total: number): Block => ({
  html: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:collapse;">
<tr><th align="left" style="padding:8px 0;font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:${MUTED};border-bottom:2px solid ${LINE};">Product</th><th align="center" style="padding:8px 4px;font-size:12px;text-transform:uppercase;color:${MUTED};border-bottom:2px solid ${LINE};">Qty</th><th align="right" style="padding:8px 0;font-size:12px;text-transform:uppercase;color:${MUTED};border-bottom:2px solid ${LINE};">Price</th></tr>
${items
  .map(
    (i) =>
      `<tr><td style="padding:12px 0;font-size:15px;color:${INK};border-bottom:1px solid ${LINE};"><strong>${esc(i.name)}</strong>${i.option ? `<br><span style="font-size:13px;color:${MUTED};">${esc(i.option)}</span>` : ""}<br><span style="font-size:13px;color:${MUTED};">${esc(ksh(i.unitPrice))} each</span></td><td align="center" style="padding:12px 4px;font-size:15px;color:${INK};border-bottom:1px solid ${LINE};">${i.qty}</td><td align="right" style="padding:12px 0;font-size:15px;color:${INK};border-bottom:1px solid ${LINE};white-space:nowrap;">${esc(ksh(i.lineTotal))}</td></tr>`,
  )
  .join("")}
<tr><td colspan="2" style="padding:14px 0 0;font-size:16px;font-weight:700;color:${INK};">Total</td><td align="right" style="padding:14px 0 0;font-size:18px;font-weight:700;color:${INK};white-space:nowrap;">${esc(ksh(total))}</td></tr>
</table>`,
  text: `${items.map((i) => `- ${i.name}${i.option ? ` (${i.option})` : ""} x ${i.qty} @ ${ksh(i.unitPrice)} = ${ksh(i.lineTotal)}`).join("\n")}\nTotal: ${ksh(total)}`,
});

const button = (label: string, url: string): Block => ({
  html: `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:4px 0 24px;"><tr><td style="border-radius:8px;background:${BRAND};"><a href="${esc(safeUrl(url))}" style="display:inline-block;padding:14px 26px;font-size:16px;font-weight:700;color:${NAVY};text-decoration:none;border-radius:8px;">${esc(label)}</a></td></tr></table>`,
  text: `${label}: ${safeUrl(url)}`,
});

const heading = (s: string): Block => ({
  html: `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:${NAVY};font-weight:700;">${esc(s)}</h1>`,
  text: s.toUpperCase(),
});

const sub = (s: string): Block => ({
  html: `<h2 style="margin:8px 0 10px;font-size:16px;color:${NAVY};">${esc(s)}</h2>`,
  text: `\n${s}`,
});

function support(): Block {
  const m = config.mail;
  const email = m.replyTo || "info@protrackgps.co.ke";
  return {
    html: `<p style="margin:8px 0 0;font-size:14px;line-height:1.55;color:${MUTED};">Questions? Call or WhatsApp <strong style="color:${INK};">${esc(m.supportPhone)}</strong> or email <a href="mailto:${esc(email)}" style="color:#a64804;">${esc(email)}</a>.</p>`,
    text: `Questions? Call or WhatsApp ${m.supportPhone} or email ${email}.`,
  };
}

function layout(preheader: string, blocks: Block[], footerNote: string): { html: string; text: string } {
  const site = config.siteUrl;
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><title>Protrack GPS</title></head>
<body style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f4f6;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;">
<tr><td style="padding:22px 28px;border-bottom:4px solid ${BRAND};"><a href="${esc(site)}"><img src="${esc(site)}/logo.png" width="170" height="25" alt="Protrack GPS" style="display:block;border:0;width:170px;height:auto;"></a></td></tr>
<tr><td style="padding:28px 28px 24px;">${blocks.map((b) => b.html).join("\n")}</td></tr>
<tr><td style="padding:18px 28px;background:${NAVY};font-size:12px;line-height:1.6;color:#cbd5e1;">Protrack GPS · Nairobi, Kenya · <a href="${esc(site)}" style="color:#ffffff;">protrackgps.co.ke</a><br>${esc(footerNote)}</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${blocks.map((b) => b.text).join("\n\n")}\n\n--\nProtrack GPS, Nairobi, Kenya\n${site}\n${footerNote}`;
  return { html, text };
}

const customerFooter = "You are receiving this because you placed an order or booking with Protrack GPS.";
const adminFooter = "Internal notification for Protrack GPS staff. Do not forward: it contains customer contact details.";

/* ---------------- Subjects ---------------- */

export function subjectFor(category: Category, pl: Payload): string {
  const ref = "reference" in pl ? pl.reference : "";
  switch (category) {
    case "order_received": return `Your Protrack GPS Order Has Been Received – ${ref}`;
    case "order_confirmed": return `Your Protrack GPS Order Is Confirmed – ${ref}`;
    case "payment_received": return `Payment Received – ${ref}`;
    case "order_dispatched": return `Your Order Is On Its Way – ${ref}`;
    case "order_delivered": return `Your Order Has Been Delivered – ${ref}`;
    case "order_cancelled": return `Your Order Has Been Cancelled – ${ref}`;
    case "refund_processed": return `Refund Processed – ${ref}`;
    case "order_update": return `Update on Your Order – ${ref}`;
    case "installation_completed": return `Installation Completed – ${ref}`;
    case "booking_received": return `Your Installation Booking Request – ${ref}`;
    case "booking_confirmed": return `Your Installation Is Confirmed – ${ref}`;
    case "booking_rescheduled": return `Your Installation Has a New Time – ${ref}`;
    case "technician_assigned": return `Technician Assigned to Your Installation – ${ref}`;
    case "installation_reminder": return `Reminder: Your Installation Is Tomorrow – ${ref}`;
    case "booking_cancelled": return `Your Installation Booking Has Been Cancelled – ${ref}`;
    case "tracking_code": return `Your Protrack GPS tracking code`;
    case "admin_new_order": return `New Order Received – ${ref}`;
    case "admin_new_booking": return `New Installation Booking – ${ref}`;
  }
}

/* ---------------- Bodies ---------------- */

function orderSummary(o: OrderPayload): Block[] {
  return [
    facts([
      ["Order reference", o.reference],
      ["Order date", o.createdAt],
      ["Order status", o.statusLabel],
      ["Payment", `${o.paymentStatus} (${o.paymentMethod})`],
      ["Delivery", o.deliveryText],
      ["Installation", o.installText],
    ]),
    sub("Your order"),
    itemsTable(o.items, o.total),
  ];
}

function bookingSummary(b: BookingPayload, confirmed: boolean): Block[] {
  return [
    facts([
      ["Booking reference", b.reference],
      ["Status", b.statusLabel],
      ["Service", b.serviceLabel],
      ["Vehicle", b.vehicle],
      ["Location", b.location],
      [confirmed ? "Confirmed appointment" : "Requested date and time", confirmed ? b.confirmed : b.preferred],
      ["Technician", b.technicianName],
      ["Related order", b.orderReference],
    ]),
  ];
}

export function render(category: Category, pl: Payload): { subject: string; html: string; text: string } {
  const subject = subjectFor(category, pl);
  const built = body(category, pl);
  return { subject, ...built };
}

function body(category: Category, pl: Payload) {
  if (pl.kind === "code") {
    return layout(`Your code is ${pl.code}`, [
      heading("Your tracking code"),
      p(`Use this code to see ${pl.reference}. It expires in ${pl.minutes} minutes.`),
      {
        html: `<p style="margin:0 0 20px;font-size:34px;letter-spacing:8px;font-weight:700;color:${NAVY};font-family:'Courier New',monospace;">${esc(pl.code)}</p>`,
        text: `Code: ${pl.code}`,
      },
      p("If you did not ask for this code, you can ignore this email. Never share it with anyone, including callers who say they work for Protrack."),
      support(),
    ], customerFooter);
  }

  if (pl.kind === "order") {
    const o = pl;
    const hi = `Hello ${o.customerName},`;
    const track = button("Track My Order", o.trackUrl);
    switch (category) {
      case "order_received":
        return layout(`We have received order ${o.reference}.`, [
          heading("Thank you, we have received your order"),
          p(hi),
          p("Our team will call you to confirm your order, usually within one working day. No payment has been taken yet."),
          ...orderSummary(o), track, support(),
        ], customerFooter);
      case "order_confirmed":
        return layout(`Order ${o.reference} is confirmed.`, [heading("Your order is confirmed"), p(hi), p("We have confirmed your order and will start preparing it."), ...orderSummary(o), track, support()], customerFooter);
      case "payment_received":
        return layout(`We received your payment for ${o.reference}.`, [
          heading("Payment received"), p(hi),
          p(`We have received and checked your payment of ${ksh(o.amount ?? 0)} for order ${o.reference}. Thank you.`),
          facts([["Order reference", o.reference], ["Amount received", ksh(o.amount ?? 0)], ["Payment status", o.paymentStatus], ["Order total", ksh(o.total)]]),
          track, support(),
        ], customerFooter);
      case "order_dispatched":
        return layout(`Order ${o.reference} is on its way.`, [heading("Your order is on its way"), p(hi), p("Your order has left our office. Keep your phone nearby so the delivery team can reach you."), ...orderSummary(o), track, support()], customerFooter);
      case "order_delivered":
        return layout(`Order ${o.reference} was delivered.`, [heading("Your order has been delivered"), p(hi), p(o.installText.startsWith("Not") ? "Your order has been delivered. Enjoy your tracker." : "Your order has been delivered. We will contact you about installation."), ...orderSummary(o), track, support()], customerFooter);
      case "order_cancelled":
        return layout(`Order ${o.reference} was cancelled.`, [heading("Your order has been cancelled"), p(hi), p(`Order ${o.reference} has been cancelled.`), ...(o.reason ? [notice(`Reason: ${o.reason}`)] : []), p("If you paid for this order, our team will contact you about a refund. If this is unexpected, please contact us."), track, support()], customerFooter);
      case "refund_processed":
        return layout(`Refund for ${o.reference}.`, [heading("Your refund has been processed"), p(hi), p(`We have processed a refund of ${ksh(o.amount ?? 0)} for order ${o.reference}. Depending on your bank or M-PESA, it can take a few working days to reach you.`), facts([["Order reference", o.reference], ["Refund amount", ksh(o.amount ?? 0)], ["Payment status", o.paymentStatus]]), track, support()], customerFooter);
      case "installation_completed":
        return layout(`Installation for ${o.reference} is complete.`, [heading("Your tracker is installed"), p(hi), p("Our technician has finished installing your tracker. Download the free Protrack app to start tracking."), ...orderSummary(o), track, support()], customerFooter);
      case "order_update":
        return layout(`Update on order ${o.reference}.`, [heading("An update on your order"), p(hi), ...(o.message ? [notice(o.message)] : []), facts([["Order reference", o.reference], ["Order status", o.statusLabel]]), track, support()], customerFooter);
      case "admin_new_order":
        return layout(`New order ${o.reference} from ${o.customerName}, ${ksh(o.total)}.`, [
          heading(`New order ${o.reference}`),
          facts([
            ["Order reference", o.reference], ["Received", o.createdAt], ["Customer", o.customerName],
            ["Phone", o.customerPhone], ["Email", o.customerEmail], ["Location", o.location],
            ["Payment", `${o.paymentStatus} (${o.paymentMethod})`], ["Delivery", o.deliveryText], ["Installation", o.installText],
          ]),
          sub("Products"), itemsTable(o.items, o.total),
          button("View Order", o.adminUrl),
          p("The button opens the admin console. You need to sign in."),
        ], adminFooter);
    }
  }

  if (pl.kind === "booking") {
    const b = pl;
    const hi = `Hello ${b.customerName},`;
    const track = button("Track My Booking", b.trackUrl);
    switch (category) {
      case "booking_received":
        return layout(`We received booking request ${b.reference}.`, [
          heading("We have received your booking request"), p(hi),
          notice("This is a request, not a confirmed appointment. Our team will call you to confirm the date and time before a technician comes."),
          ...bookingSummary(b, false),
          ...(b.instructions ? [facts([["Your instructions", b.instructions]])] : []),
          track, support(),
        ], customerFooter);
      case "booking_confirmed":
        return layout(`Installation ${b.reference} is confirmed.`, [heading("Your installation is confirmed"), p(hi), p("Your appointment is confirmed. Please make sure the vehicle is available at the location below."), ...bookingSummary(b, true), track, support()], customerFooter);
      case "booking_rescheduled":
        return layout(`New time for ${b.reference}.`, [heading("Your installation has a new time"), p(hi), ...(b.reason ? [notice(b.reason)] : []), ...bookingSummary(b, true), track, support()], customerFooter);
      case "technician_assigned":
        return layout(`Technician assigned for ${b.reference}.`, [heading("A technician has been assigned"), p(hi), p("A Protrack technician will come to your appointment."), ...bookingSummary(b, true), track, support()], customerFooter);
      case "installation_reminder":
        return layout(`Reminder: installation ${b.reference} is tomorrow.`, [heading("Your installation is tomorrow"), p(hi), p("This is a reminder of your installation appointment. Please make sure the vehicle is available."), ...bookingSummary(b, true), track, support()], customerFooter);
      case "installation_completed":
        return layout(`Installation ${b.reference} is complete.`, [heading("Your installation is complete"), p(hi), p("Our technician has finished the installation. Download the free Protrack app to start tracking."), ...bookingSummary(b, true), track, support()], customerFooter);
      case "booking_cancelled":
        return layout(`Booking ${b.reference} was cancelled.`, [heading("Your booking has been cancelled"), p(hi), p(`Booking ${b.reference} has been cancelled.`), ...(b.reason ? [notice(`Reason: ${b.reason}`)] : []), p("Contact us if you would like to book a new time."), track, support()], customerFooter);
      case "admin_new_booking":
        return layout(`New booking ${b.reference} from ${b.customerName}.`, [
          heading(`New installation booking ${b.reference}`),
          facts([
            ["Booking reference", b.reference], ["Received", b.createdAt], ["Status", b.statusLabel],
            ["Customer", b.customerName], ["Phone", b.customerPhone], ["Email", b.customerEmail],
            ["Service", b.serviceLabel], ["Vehicle", b.vehicle], ["Location", b.location],
            ["Preferred appointment", b.preferred], ["Related order", b.orderReference], ["Instructions", b.instructions],
          ]),
          button("View Booking", b.adminUrl),
          p("The button opens the admin console. You need to sign in."),
        ], adminFooter);
    }
  }
  throw new Error(`Template ${category} does not accept a ${pl.kind} payload`);
}

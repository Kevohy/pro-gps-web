import { z } from "zod";
import { isPlainAddress } from "./config.ts";
import { addDays, COUNTIES, nairobiToday, normaliseKenyanPhone } from "./util.ts";

/*
 * Everything a browser sends is checked here before it reaches the database.
 * Unknown fields are rejected (strict), text is trimmed and length-limited.
 */

const text = (min: number, max: number, label: string) =>
  z.string({ error: `${label} is required` }).trim().min(min, `${label} is too short`).max(max, `${label} is too long`)
    .refine((s) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(s), `${label} contains characters that are not allowed`);

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} is too long`).optional().transform((s) => (s ? s : undefined));

export const emailField = z.string({ error: "Email address is required" }).trim().toLowerCase().max(254)
  .refine((s) => isPlainAddress(s) && /\.[a-z]{2,}$/i.test(s), "Enter a valid email address");

const phoneField = z.string({ error: "Phone number is required" }).trim().max(20)
  .transform((s, ctx) => {
    const p = normaliseKenyanPhone(s);
    if (!p) ctx.addIssue({ code: "custom", message: "Enter a Kenyan mobile number, for example 0712 345 678" });
    return p ?? "";
  });

/** Promo code as typed. Checked against the database; never trusted for an amount. */
const couponField = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/, "This promo code is not valid for this order.").optional();
/** Cloudflare Turnstile token, checked with Cloudflare by the server when enabled. */
export const turnstileField = z.string().max(2048).optional();

const idempotencyKey = z.string().regex(/^[A-Za-z0-9_-]{16,100}$/, "Missing or invalid request key");

const customer = z.strictObject({ name: text(2, 80, "Name"), phone: phoneField, email: emailField });

const county = z.string().refine((s) => COUNTIES.includes(s), "Choose a county");

export const slot = z.enum(["morning", "midday", "afternoon"], { error: "Choose a time slot" });

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date").refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)), "Choose a valid date");

/** Customers may request from tomorrow up to 90 days ahead (Nairobi calendar). */
export const futureDay = day.refine((d) => d > nairobiToday() && d <= addDays(nairobiToday(), 90), "Choose a date from tomorrow up to 90 days ahead");

/** Cart lines: whole, positive quantities within limits. Prices are never accepted. */
const cartItems = z.array(z.strictObject({
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/, "Unknown product"),
  qty: z.number({ error: "Quantity must be a whole number" }).int("Quantity must be a whole number").min(1, "Quantity must be at least 1").max(20, "Quantity is too high"),
  optionId: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),
})).min(1, "Your cart is empty").max(10, "Too many different products in one order");

/** Asking the server for the price of a cart (and a promo code) before ordering. */
export const quoteInput = z.strictObject({ items: cartItems, couponCode: couponField });

export const orderInput = z.strictObject({
  idempotencyKey,
  customer,
  address: z.strictObject({ county, town: text(2, 60, "Town"), location: text(3, 200, "Location") }),
  items: cartItems,
  fulfilment: z.enum(["delivery", "collection"]),
  install: z.enum(["technician", "later", "none"]),
  payment: z.enum(["mpesa", "card", "cash_on_installation"]),
  notes: optionalText(500, "Notes"),
  couponCode: couponField,
  // The total the customer was shown. Only compared: if the server total differs, nothing
  // is saved and the customer is asked to confirm the new total. It never sets a price.
  expectedTotal: z.number().int().min(0).max(100_000_000).optional(),
  turnstileToken: turnstileField,
});
export type OrderInput = z.infer<typeof orderInput>;

export const vehicle = z.strictObject({
  type: text(2, 40, "Vehicle type"),
  make: text(1, 40, "Vehicle make"),
  model: text(1, 40, "Vehicle model"),
  year: z.string().trim().regex(/^(19[5-9]\d|20\d{2})?$/, "Enter a year like 2018").optional().transform((s) => s || undefined),
  reg: z.string().trim().toUpperCase().max(12, "Registration is too long").regex(/^[A-Z0-9 ]*$/, "Use letters and numbers only").optional().transform((s) => s || undefined),
});

export const bookingInput = z.strictObject({
  idempotencyKey,
  customer,
  service: z.string().regex(/^[a-z0-9-]{2,60}$/, "Choose what you would like installed"),
  vehicle,
  address: z.strictObject({
    county,
    town: text(2, 60, "Town"),
    location: text(3, 200, "Address or landmark"),
    place: z.enum(["home", "work", "other"]),
  }),
  preferred: z.strictObject({ date: futureDay, slot }),
  turnstileToken: turnstileField,
  orderReference: z.string().trim().toUpperCase().regex(/^PT-ORD-\d{4}-\d{6}$/, "Order reference looks like PT-ORD-2026-000001").optional(),
  notes: optionalText(500, "Instructions"),
});
export type BookingInput = z.infer<typeof bookingInput>;

export const appointment = z.strictObject({ date: day, slot });

export const actionPayload = z.strictObject({
  note: optionalText(1000, "Note"),
  reason: optionalText(300, "Reason"),
  customerMessage: optionalText(500, "Message"),
  appointment: appointment.optional(),
  technicianId: z.uuid().optional(),
  staffId: z.uuid().nullable().optional(),
  amount: z.number().int().positive().max(10_000_000).optional(),
  reference: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{4,40}$/, "Enter the payment reference, for example the M-PESA code").optional(),
  vehicle: vehicle.optional(),
}).prefault({});
export type ActionPayload = z.infer<typeof actionPayload>;

export const referenceField = z.string().trim().toUpperCase().max(30);

/** First readable message from a validation error. */
export function firstIssue(e: z.ZodError) {
  const i = e.issues[0];
  return i?.message && !/^Invalid input/.test(i.message) ? i.message : "Please check the details and try again.";
}

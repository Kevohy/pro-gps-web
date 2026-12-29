import { timingSafeEqual } from "node:crypto";
import type pg from "pg";
import { z } from "zod";
import { config } from "./config.ts";
import { one, pool, tx } from "./db.ts";
import type { PaymentStatus } from "./domain.ts";
import { queueOrderCustomerEmail } from "./email/outbox.ts";
import { securityEvent } from "./guard.ts";
import { adminNotify, orderHistory, type Actor } from "./records.ts";
import { bad, conflict, HttpError, ksh, normaliseKenyanPhone, notFound } from "./util.ts";

/*
 * Payments. An order is only marked paid from VERIFIED evidence:
 *  - a finance officer who checked the money arrived and enters its reference; or
 *  - an M-PESA payment request this server created (amount taken from the order),
 *    whose callback arrives on a secret address AND is confirmed by asking
 *    Safaricom directly (STK Push Query) before anything is recorded.
 * A browser message, a success page or a code typed by a customer is never proof.
 * Amounts are whole shillings. A payment smaller than the balance leaves the order
 * partially paid; money beyond the total is recorded and flagged as overpaid.
 */

type Row = Record<string, any>;

export type PaymentEvidence = {
  amount: number;
  reference: string;
  source: "staff" | "mpesa";
  method: string;
  staff: (Actor & { id: string }) | null;
  note?: string | null;
  /** Provider payments may exceed the balance (the customer really paid it); staff entries may not. */
  allowOverpay: boolean;
};

/** Records one verified payment against a locked order row. Duplicates (same reference) are refused or ignored. */
export async function applyPayment(c: pg.PoolClient, o: Row, p: PaymentEvidence): Promise<{ duplicate: boolean; status: PaymentStatus }> {
  if (!Number.isInteger(p.amount) || p.amount <= 0) throw bad("The payment amount must be a whole number of shillings above zero.");
  const reference = p.reference.trim().toUpperCase();
  const seen = await one<{ order_id: string; amount: number }>(c, `select order_id, amount from payments where kind = 'payment' and lower(evidence_reference) = lower($1)`, [reference]);
  if (seen) {
    if (p.source !== "staff" && seen.order_id === o.id && seen.amount === p.amount) return { duplicate: true, status: o.payment_status };
    throw conflict("This payment reference has already been recorded.", "duplicate_payment");
  }
  const outstanding = o.total - (o.amount_paid - o.amount_refunded);
  if (!p.allowOverpay && p.amount > outstanding) throw bad(`The amount is more than the ${ksh(Math.max(outstanding, 0))} still owed.`);

  await c.query(
    `insert into payments (order_id, kind, method, amount, evidence_reference, note, recorded_by, source, currency) values ($1,'payment',$2,$3,$4,$5,$6,$7,'KES')`,
    [o.id, p.method, p.amount, reference, p.note ?? null, p.staff?.id ?? null, p.source],
  );
  const paid = o.amount_paid + p.amount;
  const net = paid - o.amount_refunded;
  const overpaid = Math.max(0, net - o.total);
  const to: PaymentStatus = net >= o.total ? "paid" : "partially_paid";
  await c.query(`update orders set amount_paid = $2, amount_overpaid = $3, payment_status = $4, updated_at = now() where id = $1`, [o.id, paid, overpaid, to]);
  const actor: Actor = p.staff ?? { type: "system", name: "M-PESA (verified)" };
  const h = await orderHistory(c, o.id, {
    field: "payment", from: o.payment_status, to,
    action: `Payment of ${ksh(p.amount)} recorded (ref ${reference}, ${p.source === "staff" ? "checked by staff" : "verified with Safaricom"})`,
    customerMessage: `We received your payment of ${ksh(p.amount)}.`,
  }, actor);
  if (overpaid > 0) {
    await adminNotify(c, {
      type: "payment_overpaid", title: "Overpayment to review",
      lines: [o.reference, `${ksh(overpaid)} more than the order total (ref ${reference})`], href: `/admin/orders/${o.id}`, orderId: o.id, dedupeKey: `overpaid:${o.id}:${reference}`,
    });
  }
  o.amount_paid = paid;
  o.payment_status = to;
  await queueOrderCustomerEmail(c, o.id, "payment_received", h, { amount: p.amount }, actor.name);
  return { duplicate: false, status: to };
}

/* ====================================================================== */
/* M-PESA (Daraja STK Push). Off unless configured.                        */
/* ====================================================================== */

export const mpesaEnabled = () =>
  !!(config.mpesa.env && config.mpesa.consumerKey && config.mpesa.consumerSecret && config.mpesa.shortcode && config.mpesa.passkey && config.mpesa.callbackToken.length >= 32 && config.mpesa.callbackBase);

const base = () => (config.mpesa.env === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke");

function timestamp() {
  // YYYYMMDDHHmmss in Nairobi time, as Daraja expects.
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${g("year")}${g("month")}${g("day")}${g("hour")}${g("minute")}${g("second")}`;
}

async function accessToken() {
  const auth = Buffer.from(`${config.mpesa.consumerKey}:${config.mpesa.consumerSecret}`).toString("base64");
  const r = await fetch(`${base()}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`MPESA_AUTH_${r.status}`);
  return ((await r.json()) as { access_token: string }).access_token;
}

async function daraja(path: string, body: Record<string, unknown>) {
  const r = await fetch(`${base()}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  const j = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok) throw new Error(`MPESA_HTTP_${r.status}`);
  return j;
}

/** Calls to Safaricom. Replaced by a fake in automated tests: no real money moves in tests. */
export const mpesaApi = {
  async stkPush(x: { amount: number; phone: string; accountReference: string }) {
    const ts = timestamp();
    const password = Buffer.from(`${config.mpesa.shortcode}${config.mpesa.passkey}${ts}`).toString("base64");
    const j = await daraja("/mpesa/stkpush/v1/processrequest", {
      BusinessShortCode: config.mpesa.shortcode, Password: password, Timestamp: ts, TransactionType: "CustomerPayBillOnline",
      Amount: x.amount, PartyA: x.phone, PartyB: config.mpesa.shortcode, PhoneNumber: x.phone,
      CallBackURL: `${config.mpesa.callbackBase}/v1/payments/mpesa/callback/${config.mpesa.callbackToken}`,
      AccountReference: x.accountReference, TransactionDesc: "Protrack GPS order",
    });
    if (String(j.ResponseCode) !== "0") throw new Error(`MPESA_REJECTED_${String(j.ResponseCode ?? "unknown")}`);
    return { checkoutRequestId: String(j.CheckoutRequestID), merchantRequestId: String(j.MerchantRequestID) };
  },
  /** Asks Safaricom directly whether a payment request succeeded. */
  async stkQuery(checkoutRequestId: string) {
    const ts = timestamp();
    const password = Buffer.from(`${config.mpesa.shortcode}${config.mpesa.passkey}${ts}`).toString("base64");
    // Asked with OUR shortcode and passkey: a success here means the money reached our merchant account.
    const j = await daraja("/mpesa/stkpushquery/v1/query", { BusinessShortCode: config.mpesa.shortcode, Password: password, Timestamp: ts, CheckoutRequestID: checkoutRequestId });
    return { resultCode: String(j.ResultCode ?? ""), checkoutRequestId: String(j.CheckoutRequestID ?? "") };
  },
};

/** Starts an M-PESA payment for the balance of an order. The amount always comes from the order. */
export async function requestMpesaPayment(orderId: string, phoneInput: string) {
  if (!mpesaEnabled()) throw notFound();
  const phone = normaliseKenyanPhone(phoneInput);
  if (!phone) throw bad("Enter a Kenyan M-PESA number, for example 0712 345 678.");
  const o = await one<Row>(pool, `select id, reference, total, amount_paid, amount_refunded, status, payment_method from orders where id = $1`, [orderId]);
  if (!o) throw notFound();
  if (o.status === "cancelled") throw conflict("This order was cancelled.");
  const amount = o.total - (o.amount_paid - o.amount_refunded);
  if (amount <= 0) throw conflict("This order is already paid.");
  const pending = await one<{ n: number }>(pool, `select count(*)::int as n from payment_requests where order_id = $1 and created_at > now() - interval '10 minutes'`, [o.id]);
  if (pending!.n >= 3) throw new HttpError(429, "rate_limited", "Please complete the M-PESA prompt on your phone, or wait a few minutes and try again.");
  const msisdn = `254${phone.replace(/^0/, "")}`;
  const r = await mpesaApi.stkPush({ amount, phone: msisdn, accountReference: o.reference });
  await pool.query(
    `insert into payment_requests (order_id, provider, checkout_request_id, merchant_request_id, amount, phone) values ($1,'mpesa',$2,$3,$4,$5)`,
    [o.id, r.checkoutRequestId, r.merchantRequestId, amount, msisdn],
  );
  return { amount };
}

const callbackSchema = z.object({
  Body: z.object({
    stkCallback: z.object({
      MerchantRequestID: z.string().max(100),
      CheckoutRequestID: z.string().max(100),
      ResultCode: z.union([z.number(), z.string()]),
      ResultDesc: z.string().max(300).optional(),
      CallbackMetadata: z.object({ Item: z.array(z.object({ Name: z.string().max(60), Value: z.union([z.string(), z.number()]).optional() })).max(20) }).optional(),
    }),
  }),
});

function sameSecret(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Handles Safaricom's STK callback. Always answers "accepted" to Safaricom for a
 * well-formed message (so it stops retrying), but only records money after the
 * server-to-server check. Each callback is processed once.
 */
export async function handleMpesaCallback(pathToken: string, ip: string, raw: unknown) {
  if (!config.mpesa.callbackToken || !sameSecret(pathToken, config.mpesa.callbackToken)) {
    await securityEvent("payment.callback_rejected", { reason: "bad_token" }, "denied");
    throw notFound();
  }
  if (config.mpesa.callbackIps.length && !config.mpesa.callbackIps.includes(ip)) {
    await securityEvent("payment.callback_rejected", { reason: "ip_not_allowed" }, "denied");
    throw notFound();
  }
  const parsed = callbackSchema.safeParse(raw);
  if (!parsed.success) {
    await securityEvent("payment.callback_rejected", { reason: "bad_format" }, "denied");
    throw bad("Bad request");
  }
  const cb = parsed.data.Body.stkCallback;
  const item = (name: string) => cb.CallbackMetadata?.Item.find((i) => i.Name === name)?.Value;

  // Ask Safaricom before opening the transaction (network calls never hold database locks).
  const success = String(cb.ResultCode) === "0";
  let verified: "yes" | "no" | "error" = "no";
  if (success) {
    try {
      const q = await mpesaApi.stkQuery(cb.CheckoutRequestID);
      // Safaricom must confirm success for this exact payment request.
      verified = q.resultCode === "0" && q.checkoutRequestId === cb.CheckoutRequestID ? "yes" : "no";
    } catch {
      verified = "error";
    }
  }

  const outcome = await tx(async (c) => {
    const req = await one<Row>(c, `select * from payment_requests where checkout_request_id = $1 for update`, [cb.CheckoutRequestID]);
    const record = async (o: string, detail?: string) => {
      const ins = await c.query(`insert into payment_callbacks (provider, event_id, outcome, detail) values ('mpesa',$1,$2,$3) on conflict do nothing`, [cb.CheckoutRequestID, o, detail ?? null]);
      return ins.rowCount === 1 ? o : "duplicate";
    };
    if (!req) return record("unknown_request");
    if (req.status !== "pending" && req.status !== "unverified") return record("duplicate");
    if (req.merchant_request_id && req.merchant_request_id !== cb.MerchantRequestID) return record("mismatch", "merchant request id");

    const o = (await one<Row>(c, `select * from orders where id = $1 for update`, [req.order_id]))!;
    if (!success) {
      await c.query(`update payment_requests set status = 'failed', result_code = $2, updated_at = now() where id = $1`, [req.id, String(cb.ResultCode)]);
      await orderHistory(c, o.id, { field: "event", action: `M-PESA payment not completed (code ${String(cb.ResultCode)})` }, { type: "system", name: "M-PESA" });
      return record("not_paid", String(cb.ResultCode));
    }
    if (verified !== "yes") {
      // The callback says paid but Safaricom did not confirm it (or could not be reached): do not record money.
      await c.query(`update payment_requests set status = 'unverified', result_code = $2, updated_at = now() where id = $1`, [req.id, verified]);
      await adminNotify(c, { type: "payment_check", title: "M-PESA payment to check", lines: [o.reference, "Safaricom did not confirm this payment. Check the M-PESA statement."], href: `/admin/orders/${o.id}`, orderId: o.id, dedupeKey: `mpesa-unverified:${req.id}` });
      return verified === "error" ? "verify_unavailable" : record("verify_failed");
    }
    const amount = Number(item("Amount"));
    const receipt = String(item("MpesaReceiptNumber") ?? "");
    if (!Number.isInteger(amount) || amount <= 0 || !/^[A-Z0-9]{6,20}$/i.test(receipt)) return record("bad_metadata");
    // The prompt's amount is set by us and cannot be changed on the phone. A different amount
    // means a fault or a forged message: keep it for staff to check, record no money.
    if (amount !== req.amount) {
      await c.query(`update payment_requests set status = 'unverified', result_code = 'amount_mismatch', updated_at = now() where id = $1`, [req.id]);
      await adminNotify(c, { type: "payment_check", title: "M-PESA amount to check", lines: [o.reference, `Requested ${ksh(req.amount)}, notice says ${ksh(amount)} (ref ${receipt}). Check the M-PESA statement before recording it.`], href: `/admin/orders/${o.id}`, orderId: o.id, dedupeKey: `mpesa-amount:${req.id}` });
      return record("amount_mismatch", receipt);
    }
    const r = await applyPayment(c, o, { amount, reference: receipt, source: "mpesa", method: "mpesa", staff: null, note: null, allowOverpay: true });
    await c.query(`update payment_requests set status = 'paid', result_code = '0', updated_at = now() where id = $1`, [req.id]);
    return record(r.duplicate ? "duplicate" : "paid", receipt);
  });
  if (outcome !== "paid" && outcome !== "duplicate") await securityEvent("payment.callback", { outcome }, outcome === "not_paid" ? "success" : "failure");
  return outcome;
}

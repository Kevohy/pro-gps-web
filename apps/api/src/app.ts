import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { streamSSE } from "hono/streaming";
import { getConnInfo } from "@hono/node-server/conninfo";
import { z, ZodError } from "zod";
import { config } from "./config.ts";
import { pool, tx } from "./db.ts";
import { addCustomerNote, emailEvents, emailHealth, emailList, markRead, snapshot, templateList, templatePreview } from "./admin.ts";
import { accountOverview, changePassword, login, logout, reauthenticate, requireRecentSignIn, revokeAllSessions, revokeSession, session, type StaffSession } from "./auth.ts";
import { changePrice, couponInput, createCoupon, listCoupons, priceChangeInput, priceHistory, setCouponActive } from "./catalog-admin.ts";
import { checkTurnstile, financialFields, limitOrThrow, overLimit, requestContext, securityEvent } from "./guard.ts";
import { handleMpesaCallback, mpesaEnabled, requestMpesaPayment } from "./payments.ts";
import { priceCart } from "./pricing.ts";
import { randomUUID } from "node:crypto";
import { bookingAction, createBooking, customerBooking } from "./bookings.ts";
import { checkSmtp } from "./email/worker.ts";
import { handleSnsPost } from "./email/ses-events.ts";
import { subscribe } from "./events.ts";
import { createOrder, customerCancelRequest, customerOrder, orderAction, resendEmail } from "./orders.ts";
import { activity, type Actor } from "./records.ts";
import { endSession, placedEntity, requestCode, sessionEntity, tracked, verifyCode, type Kind } from "./tracking.ts";
import { actionPayload, bookingInput, emailField, firstIssue, orderInput, quoteInput, referenceField, turnstileField } from "./validate.ts";
import { type BookingAction, type OrderAction } from "./domain.ts";
import { errorCode, HttpError } from "./util.ts";

type Env = { Variables: { staff: StaffSession; ip: string; requestId: string } };

const COOKIES = {
  // "__Host-" makes the browser refuse the cookie unless it is Secure, host-only and for "/".
  admin: config.cookieSecure ? "__Host-pt_admin" : "pt_admin",
  track: (k: Kind) => `pt_track_${k}`,
  placed: (k: Kind) => `pt_placed_${k}`,
};

const cookieOpts = (maxAge: number) => ({ httpOnly: true, secure: config.cookieSecure, sameSite: "Strict" as const, path: "/", maxAge });

/* ---------------- Small in-memory rate limiter (per process) ---------------- */

const buckets = new Map<string, { n: number; start: number }>();
function limited(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.start > windowMs) {
    buckets.set(key, { n: 1, start: now });
    if (buckets.size > 50_000) for (const [k, v] of buckets) if (now - v.start > windowMs) buckets.delete(k);
    return false;
  }
  b.n += 1;
  return b.n > max;
}

function clientIp(c: Context) {
  // Only the one header the proxy in front sets is trusted (visitors can send any header).
  if (config.trustProxy) {
    const v = c.req.header(config.clientIpHeader);
    const h = config.clientIpHeader === "x-forwarded-for" ? v?.split(",").at(-1)?.trim() : v?.trim();
    if (h) return h.slice(0, 64);
  }
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    return "unknown";
  }
}

async function json(c: Context) {
  try {
    return await c.req.json();
  } catch {
    throw new HttpError(400, "bad_json", "Bad request");
  }
}

const SENSITIVE_ORDER_ACTIONS = ["record_payment", "refund", "payment_failed", "mark_payment_pending"];

const staffActor = (s: StaffSession, ip: string): Actor & { id: string } => ({ type: "staff", id: s.id, name: s.name, ip });

export function buildApp() {
  const app = new Hono<Env>();

  app.use("*", async (c, next) => {
    const ip = clientIp(c);
    c.set("ip", ip);
    const requestId = randomUUID();
    c.set("requestId", requestId);
    await requestContext.run({ requestId, ip }, next);
    c.header("X-Request-Id", requestId);
    c.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    c.header("Cache-Control", "no-store");
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Referrer-Policy", "no-referrer");
    c.header("X-Frame-Options", "DENY");
  });

  // State-changing requests: JSON only, small, from our own website (no cross-site requests).
  app.use("/v1/*", async (c, next) => {
    if (c.req.method === "GET" || c.req.method === "HEAD") return next();
    // Server-to-server notifications (Amazon SNS, Safaricom) authenticate in their own way.
    if (c.req.path.startsWith("/v1/webhooks/") || c.req.path.startsWith("/v1/payments/mpesa/callback/")) return next();
    if (!(c.req.header("content-type") ?? "").startsWith("application/json")) throw new HttpError(415, "json_only", "Send JSON");
    const origin = c.req.header("origin");
    // Admin requests only from the console; customer requests only from the website.
    const allowed = c.req.path.startsWith("/v1/admin/") ? config.adminOrigins : config.allowedOrigins;
    if (!origin || !allowed.includes(origin)) {
      await securityEvent("security.bad_origin", { path: c.req.path.split("/").slice(0, 3).join("/") }, "denied");
      throw new HttpError(403, "bad_origin", "Request refused");
    }
    if (c.req.header("x-requested-with") !== "protrack") throw new HttpError(403, "bad_request", "Request refused");
    return next();
  });
  const smallBodies = bodyLimit({ maxSize: 32 * 1024, onError: () => { throw new HttpError(413, "too_large", "Request too large"); } });
  app.use("/v1/*", (c, next) => (c.req.path.startsWith("/v1/webhooks/") ? next() : smallBodies(c, next)));

  app.onError(async (e, c) => {
    if (e instanceof HttpError) {
      if (e.status === 403 && c.req.path.startsWith("/v1/admin/") && e.code === "forbidden") {
        const s = c.get("staff");
        await securityEvent("security.access_denied", { path: c.req.routePath }, "denied", s ? { type: "staff", id: s.id, name: s.name } : undefined);
      }
      return c.json({ ...e.extra, error: e.code, message: e.message }, e.status as 400);
    }
    if (e instanceof ZodError) {
      // Many rejected orders or bookings from one connection look like probing: record it once per burst.
      if (c.req.method === "POST" && /^\/v1\/(orders|bookings)/.test(c.req.path)) {
        const over = await overLimit(`invalid:${c.get("ip")}`, 10, 600).catch(() => false);
        if (over) await securityEvent("security.repeated_invalid_submissions", { path: c.req.path }, "denied");
      }
      return c.json({ error: "invalid", message: firstIssue(e) }, 400);
    }
    console.error(`[api] ${c.req.method} ${c.req.routePath}: ${errorCode(e)} ${(e as Error).name} request=${c.get("requestId") ?? ""}`);
    return c.json({ error: "server_error", message: "Something went wrong on our side. Nothing was saved. Please try again." }, 500);
  });
  app.notFound((c) => c.json({ error: "not_found", message: "Not found" }, 404));

  /* ---------------- Health ---------------- */

  app.get("/health", async (c) => {
    try {
      await pool.query("select 1");
      return c.json({ ok: true, db: "ok" });
    } catch {
      return c.json({ ok: false, db: "unreachable" }, 503);
    }
  });

  /* ---------------- Public: orders and bookings ---------------- */

  app.post("/v1/orders", async (c) => {
    const ip = c.get("ip");
    await limitOrThrow(`order:${ip}`, 30, 600, "Too many orders from this connection. Please wait a few minutes.");
    const raw = await json(c);
    // Prices, totals and statuses are never accepted from a browser. Record the attempt.
    const sent = financialFields(raw);
    if (sent.length) {
      await securityEvent("security.rejected_financial_fields", { fields: sent }, "denied");
      throw new HttpError(400, "unexpected_fields", "Prices and totals are set by Protrack. Please refresh the page and try again.");
    }
    const input = orderInput.parse(raw);
    await checkTurnstile(input.turnstileToken, ip);
    const r = await createOrder(input, ip);
    if (r.confirmationToken) setCookie(c, COOKIES.placed("order"), `${r.id}.${r.confirmationToken}`, cookieOpts(7 * 86400));
    // A replay from the same browser keeps its existing cookie; it still gets the reference.
    return c.json({ reference: r.reference, replay: r.replay }, r.replay ? 200 : 201);
  });

  app.post("/v1/bookings", async (c) => {
    const ip = c.get("ip");
    await limitOrThrow(`booking:${ip}`, 30, 600, "Too many bookings from this connection. Please wait a few minutes.");
    const input = bookingInput.parse(await json(c));
    await checkTurnstile(input.turnstileToken, ip);
    const r = await createBooking(input, ip);
    if (r.confirmationToken) setCookie(c, COOKIES.placed("booking"), `${r.id}.${r.confirmationToken}`, cookieOpts(7 * 86400));
    return c.json({ reference: r.reference, replay: r.replay }, r.replay ? 200 : 201);
  });

  /** The real price of a cart (and promo code), worked out by the server. Changes nothing. */
  app.post("/v1/orders/quote", async (c) => {
    await limitOrThrow(`quote:${c.get("ip")}`, 60, 600, "Too many requests. Please wait a few minutes.");
    const input = quoteInput.parse(await json(c));
    const priced = await tx((db) => priceCart(db, input.items, input.couponCode, { lock: false }));
    return c.json({
      lines: priced.lines.map((l) => ({ slug: l.slug, optionId: l.optionId, name: l.name, optionLabel: l.optionLabel, qty: l.qty, unitPrice: l.unit, lineTotal: l.total })),
      subtotal: priced.subtotal, deliveryFee: priced.deliveryFee, installationFee: priced.installationFee, discount: priced.discount, total: priced.total,
      currency: "KES", coupon: priced.coupon,
    });
  });

  /** The confirmation page: only the browser that placed it (cookie), or a verified tracking session. */
  app.get("/v1/orders/:reference", async (c) => {
    const ref = referenceField.parse(c.req.param("reference"));
    const id = (await placedEntity("order", getCookie(c, COOKIES.placed("order")))) ?? (await sessionEntity("order", getCookie(c, COOKIES.track("order"))));
    const o = id ? await customerOrder(pool, id) : null;
    if (!o || o.reference !== ref) throw new HttpError(404, "not_found", "We could not show this order here. Use Track My Order with your email address.");
    return c.json({ order: o });
  });

  app.get("/v1/bookings/:reference", async (c) => {
    const ref = referenceField.parse(c.req.param("reference"));
    const id = (await placedEntity("booking", getCookie(c, COOKIES.placed("booking")))) ?? (await sessionEntity("booking", getCookie(c, COOKIES.track("booking"))));
    const b = id ? await customerBooking(pool, id) : null;
    if (!b || b.reference !== ref) throw new HttpError(404, "not_found", "We could not show this booking here. Use Track My Booking with your email address.");
    return c.json({ booking: b });
  });

  /* ---------------- Public: tracking ---------------- */

  const kindParam = (c: Context) => z.enum(["order", "booking"]).parse(c.req.param("kind")) as Kind;

  app.post("/v1/track/:kind/code", async (c) => {
    const kind = kindParam(c);
    const ip = c.get("ip");
    await limitOrThrow(`code:${ip}`, 20, 3600, "Too many code requests. Please try again later.");
    const body = z.strictObject({ turnstileToken: turnstileField, reference: referenceField.pipe(z.string().regex(kind === "order" ? /^PT-ORD-\d{4}-\d{6}$/ : /^PT-BKG-\d{4}-\d{6}$/, kind === "order" ? "Order references look like PT-ORD-2026-000001" : "Booking references look like PT-BKG-2026-000001")), email: emailField }).parse(await json(c));
    await checkTurnstile(body.turnstileToken, ip);
    return c.json(await requestCode(kind, body.reference, body.email, ip));
  });

  app.post("/v1/track/:kind/verify", async (c) => {
    const kind = kindParam(c);
    const ip = c.get("ip");
    await limitOrThrow(`verify:${ip}`, 30, 3600, "Too many attempts. Please try again later.");
    const body = z.strictObject({ challengeId: z.string().max(40), code: z.string().trim().max(10) }).parse(await json(c));
    const r = await verifyCode(body.challengeId, body.code);
    if (r.kind !== kind) throw new HttpError(400, "wrong_code", "That code is wrong or has expired.");
    setCookie(c, COOKIES.track(kind), r.token, cookieOpts(r.maxAgeSeconds));
    return c.json({ reference: r.reference });
  });

  app.get("/v1/track/:kind", async (c) => {
    const kind = kindParam(c);
    const rec = await tracked(kind, getCookie(c, COOKIES.track(kind)));
    if (!rec) throw new HttpError(401, "not_verified", "Verify with the code we email you to see this.");
    return c.json({ [kind]: rec });
  });

  app.post("/v1/track/:kind/logout", async (c) => {
    const kind = kindParam(c);
    await endSession(getCookie(c, COOKIES.track(kind)));
    deleteCookie(c, COOKIES.track(kind), { path: "/" });
    return c.json({ ok: true });
  });

  app.post("/v1/track/order/cancel-request", async (c) => {
    const id = (await sessionEntity("order", getCookie(c, COOKIES.track("order")))) ?? (await placedEntity("order", getCookie(c, COOKIES.placed("order"))));
    if (!id) throw new HttpError(401, "not_verified", "Verify with the code we email you first.");
    const body = z.strictObject({ reason: z.string().trim().min(3, "Tell us why you want to cancel").max(300) }).parse(await json(c));
    await customerCancelRequest(id, body.reason, c.get("ip"));
    return c.json({ ok: true });
  });

  /* ---------------- Admin: sign-in ---------------- */

  app.post("/v1/admin/login", async (c) => {
    const ip = c.get("ip");
    await limitOrThrow(`login:${ip}`, 10, 900, "Too many sign-in attempts. Wait 15 minutes.");
    const body = z.strictObject({ email: z.string().trim().max(254), password: z.string().max(200), code: z.string().trim().max(10).optional() }).parse(await json(c));
    const r = await login(body.email, body.password, ip, c.req.header("user-agent") ?? "", body.code);
    setCookie(c, COOKIES.admin, r.token, cookieOpts(r.maxAgeSeconds));
    return c.json({ staff: r.staff });
  });

  // Everything else under /v1/admin requires the administrator's valid session, checked here on
  // the server. session() only ever returns the one primary administrator (auth.ts).
  app.use("/v1/admin/*", async (c, next) => {
    if (c.req.path === "/v1/admin/login") return next();
    const s = await session(getCookie(c, COOKIES.admin));
    if (!s) throw new HttpError(401, "signed_out", "Please sign in.");
    c.set("staff", s);
    return next();
  });

  app.post("/v1/admin/logout", async (c) => {
    const s = c.get("staff");
    await logout(s.tokenHash);
    await activity(pool, staffActor(s, c.get("ip")), "staff.logout");
    deleteCookie(c, COOKIES.admin, { path: "/" });
    return c.json({ ok: true });
  });

  /** Confirms the password again before sensitive actions. */
  app.post("/v1/admin/reauth", async (c) => {
    const s = c.get("staff");
    await limitOrThrow(`reauth:${s.id}`, 10, 900, "Too many attempts. Wait 15 minutes.");
    const body = z.strictObject({ password: z.string().max(200), code: z.string().trim().max(10).optional() }).parse(await json(c));
    await reauthenticate(s, body.password, body.code, c.get("ip"));
    return c.json({ ok: true });
  });

  app.get("/v1/admin/me", (c) => {
    const s = c.get("staff");
    return c.json({ id: s.id, name: s.name, email: s.email });
  });

  /* ---------------- Admin: my account and security ---------------- */

  app.get("/v1/admin/account", async (c) => c.json(await accountOverview(c.get("staff"))));

  app.post("/v1/admin/account/password", async (c) => {
    const s = c.get("staff");
    await limitOrThrow(`reauth:${s.id}`, 10, 900, "Too many attempts. Wait 15 minutes.");
    const body = z.strictObject({ current: z.string().max(200), password: z.string().max(200), code: z.string().trim().max(10).optional() }).parse(await json(c));
    await changePassword(s, body.current, body.code, body.password, c.get("ip"));
    return c.json({ ok: true });
  });

  app.post("/v1/admin/account/sessions/:id/revoke", async (c) => {
    const s = c.get("staff");
    const id = z.string().regex(/^[0-9a-f]{16}$/).parse(c.req.param("id"));
    await revokeSession(s, id, c.get("ip"));
    return c.json({ ok: true });
  });

  /** Signs out every device, this one included. */
  app.post("/v1/admin/account/sessions/revoke-all", async (c) => {
    await revokeAllSessions(c.get("staff"), c.get("ip"));
    deleteCookie(c, COOKIES.admin, { path: "/" });
    return c.json({ ok: true });
  });

  app.get("/v1/admin/snapshot", async (c) => c.json(await snapshot(c.get("staff"))));

  /** Server-Sent Events: a "change" message whenever anything changes. Missed changes are fetched again on reconnect. */
  app.get("/v1/admin/events", (c) => {
    const s = c.get("staff");
    return streamSSE(c, async (stream) => {
      let pending = false;
      let timer: NodeJS.Timeout | undefined;
      const unsub = await subscribe((table) => {
        if (pending) return;
        pending = true;
        timer = setTimeout(() => {
          pending = false;
          void stream.writeSSE({ event: "change", data: JSON.stringify({ table }) }).catch(() => {});
        }, 250);
      });
      await stream.writeSSE({ event: "hello", data: JSON.stringify({ at: new Date().toISOString() }), retry: 3000 });
      let alive = true;
      stream.onAbort(() => { alive = false; });
      while (alive) {
        await stream.sleep(25_000);
        if (!alive) break;
        // End the stream if the staff session was signed out or expired.
        if (!(await session(getCookie(c, COOKIES.admin)))) {
          await stream.writeSSE({ event: "signed_out", data: "{}" }).catch(() => {});
          break;
        }
        await stream.writeSSE({ event: "ping", data: String(Date.now()) }).catch(() => { alive = false; });
      }
      clearTimeout(timer);
      unsub();
      void s;
    });
  });

  app.post("/v1/admin/orders/:id/actions", async (c) => {
    const s = c.get("staff");
    const id = z.uuid().parse(c.req.param("id"));
    const body = z.strictObject({ action: z.string().max(40), payload: actionPayload }).parse(await json(c));
    // Money changes need a recent sign-in (password confirmed in the last few minutes).
    if (SENSITIVE_ORDER_ACTIONS.includes(body.action)) requireRecentSignIn(s);
    await orderAction(staffActor(s, c.get("ip")), id, body.action as OrderAction, body.payload);
    return c.json({ ok: true });
  });

  app.post("/v1/admin/bookings/:id/actions", async (c) => {
    const s = c.get("staff");
    const id = z.uuid().parse(c.req.param("id"));
    const body = z.strictObject({ action: z.string().max(40), payload: actionPayload }).parse(await json(c));
    await bookingAction(staffActor(s, c.get("ip")), id, body.action as BookingAction, body.payload);
    return c.json({ ok: true });
  });

  app.post("/v1/admin/customers/:id/notes", async (c) => {
    const s = c.get("staff");
    const id = z.uuid().parse(c.req.param("id"));
    const body = z.strictObject({ text: z.string().max(1000) }).parse(await json(c));
    await addCustomerNote(staffActor(s, c.get("ip")), id, body.text);
    return c.json({ ok: true });
  });

  app.post("/v1/admin/notifications/read", async (c) => {
    const body = z.strictObject({ ids: z.union([z.literal("all"), z.array(z.uuid()).max(500)]) }).parse(await json(c));
    await markRead(c.get("staff").id, body.ids);
    return c.json({ ok: true });
  });

  /* ---------------- Admin: email ---------------- */

  app.get("/v1/admin/emails", async (c) => {
    return c.json(await emailList(c.req.query("status") ?? "all", c.req.query("q") ?? ""));
  });
  app.get("/v1/admin/emails/:id", async (c) => {
    return c.json(await emailEvents(z.uuid().parse(c.req.param("id"))));
  });

  app.post("/v1/admin/emails/:id/resend", async (c) => {
    const s = c.get("staff");
    // Resends the stored email to its stored recipient. Nothing about it can be changed here.
    z.strictObject({}).parse(await json(c));
    const id = await resendEmail(staffActor(s, c.get("ip")), z.uuid().parse(c.req.param("id")));
    return c.json({ ok: true, id });
  });

  app.get("/v1/admin/email-health", async (c) => {
    return c.json(await emailHealth());
  });

  app.post("/v1/admin/email-health/check", async (c) => {
    const s = c.get("staff");
    const r = await checkSmtp();
    await activity(pool, staffActor(s, c.get("ip")), "email.smtp_check", undefined, { ok: r.ok, code: r.ok ? undefined : r.code });
    return c.json(r);
  });

  app.get("/v1/admin/email-templates", (c) => c.json({ templates: templateList() }));
  app.get("/v1/admin/email-templates/:id", (c) => c.json(templatePreview(c.req.param("id"))));

  /* ---------------- Admin: catalogue prices and promo codes ---------------- */

  app.post("/v1/admin/products/:slug/price", async (c) => {
    const s = c.get("staff");
    requireRecentSignIn(s);
    const slug = z.string().regex(/^[a-z0-9-]{2,60}$/).parse(c.req.param("slug"));
    return c.json(await changePrice(staffActor(s, c.get("ip")), slug, priceChangeInput.parse(await json(c))));
  });
  app.get("/v1/admin/products/price-history", async (c) => {
    return c.json({ history: await priceHistory() });
  });
  app.get("/v1/admin/coupons", async (c) => {
    return c.json({ coupons: await listCoupons() });
  });
  app.post("/v1/admin/coupons", async (c) => {
    const s = c.get("staff");
    requireRecentSignIn(s);
    return c.json(await createCoupon(staffActor(s, c.get("ip")), couponInput.parse(await json(c))), 201);
  });
  app.post("/v1/admin/coupons/:code/active", async (c) => {
    const s = c.get("staff");
    requireRecentSignIn(s);
    const body = z.strictObject({ active: z.boolean() }).parse(await json(c));
    await setCouponActive(staffActor(s, c.get("ip")), c.req.param("code"), body.active);
    return c.json({ ok: true });
  });

  /* ---------------- Payments: M-PESA (off unless configured) ---------------- */

  /** The customer asks for an M-PESA prompt for their order. The amount always comes from the order. */
  app.post("/v1/payments/mpesa/request", async (c) => {
    if (!mpesaEnabled()) throw new HttpError(404, "not_found", "Not found");
    const ip = c.get("ip");
    await limitOrThrow(`mpesa:${ip}`, 10, 600, "Too many payment requests. Please wait a few minutes.");
    const id = (await sessionEntity("order", getCookie(c, COOKIES.track("order")))) ?? (await placedEntity("order", getCookie(c, COOKIES.placed("order"))));
    if (!id) throw new HttpError(401, "not_verified", "Verify with the code we email you first.");
    const body = z.strictObject({ phone: z.string().trim().max(20) }).parse(await json(c));
    return c.json(await requestMpesaPayment(id, body.phone));
  });

  /** Safaricom's payment result. The secret in the address proves it came from the request we made. */
  app.post("/v1/payments/mpesa/callback/:token", async (c) => {
    await limitOrThrow(`mpesa-cb:${c.get("ip")}`, 300, 60, "Slow down");
    const raw = await c.req.json().catch(() => null);
    await handleMpesaCallback(c.req.param("token"), c.get("ip"), raw);
    return c.json({ ResultCode: 0, ResultDesc: "Accepted" });
  });

  /* ---------------- Amazon SES events (via SNS) ---------------- */

  app.post("/v1/webhooks/ses", async (c) => {
    if (limited(`sns:${c.get("ip")}`, 600, 60_000)) throw new HttpError(429, "rate_limited", "Slow down");
    const raw = await c.req.text();
    if (raw.length > 256 * 1024) throw new HttpError(413, "too_large", "Too large");
    await handleSnsPost(raw);
    return c.json({ ok: true });
  });

  return app;
}

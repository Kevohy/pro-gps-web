import { AsyncLocalStorage } from "node:async_hooks";
import { config } from "./config.ts";
import { one, pool } from "./db.ts";
import { HttpError, hmac } from "./util.ts";

/*
 * Request-wide safety tools:
 *  - a request id on every request (in the response header, the audit log and error logs);
 *  - rate limits kept in PostgreSQL, so they hold across several API containers;
 *  - Cloudflare Turnstile checks, when enabled;
 *  - security events for the audit log, without personal data, passwords, codes or tokens.
 */

export const requestContext = new AsyncLocalStorage<{ requestId: string; ip: string }>();
export const requestId = () => requestContext.getStore()?.requestId ?? null;

/**
 * Counts one attempt for `key` and says whether the limit is exceeded. Keys are hashed
 * (an IP address or email never appears in the table). Fixed window.
 */
export async function overLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  const r = await one<{ count: number }>(
    pool,
    `insert into rate_limits (key, window_start, count) values ($1, now(), 1)
     on conflict (key) do update set
       count = case when rate_limits.window_start < now() - make_interval(secs => $2) then 1 else rate_limits.count + 1 end,
       window_start = case when rate_limits.window_start < now() - make_interval(secs => $2) then now() else rate_limits.window_start end
     returning count`,
    [hmac(`rl:${key}`), windowSeconds],
  );
  return r!.count > max;
}

export async function limitOrThrow(key: string, max: number, windowSeconds: number, message: string) {
  if (await overLimit(key, max, windowSeconds)) {
    await securityEvent("security.rate_limited", { limit: key.split(":")[0] }, "denied");
    throw new HttpError(429, "rate_limited", message);
  }
}

/** A security-relevant event in the permanent audit log. Detail must never hold secrets or personal data. */
export async function securityEvent(action: string, detail: Record<string, unknown>, outcome: "success" | "failure" | "denied", actor?: { type: "customer" | "staff" | "system"; id?: string; name?: string }) {
  const ctx = requestContext.getStore();
  await pool
    .query(
      `insert into activity_log (actor_type, actor_id, actor_name, action, detail, ip, request_id, outcome) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [actor?.type ?? "system", actor?.id ?? null, actor?.name ?? "Unknown visitor", action, JSON.stringify(detail), ctx?.ip ?? null, ctx?.requestId ?? null, outcome],
    )
    .catch((e) => console.error(`[audit] Could not write ${action}: ${(e as { code?: string }).code ?? "error"}`));
}

/* ---------------- Cloudflare Turnstile ---------------- */

export const turnstileEnabled = () => !!config.turnstile.secret;

/** Checks a Turnstile token with Cloudflare (server to server). Does nothing when Turnstile is off. */
export async function checkTurnstile(token: string | undefined, ip: string) {
  if (!turnstileEnabled()) return;
  const refuse = () => new HttpError(400, "bot_check", "Please complete the security check and try again.");
  if (!token) throw refuse();
  const form = new URLSearchParams({ secret: config.turnstile.secret, response: token });
  if (ip) form.set("remoteip", ip);
  let ok = false;
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form, signal: AbortSignal.timeout(5000) });
    const j = (await r.json()) as { success?: boolean; hostname?: string };
    ok = !!j.success && (!config.turnstile.hostnames.length || config.turnstile.hostnames.includes(j.hostname ?? ""));
  } catch {
    // Cloudflare could not be reached: refuse (the customer can retry) rather than skip the check.
    throw new HttpError(503, "bot_check_unavailable", "The security check is not responding. Please try again in a moment.");
  }
  if (!ok) {
    await securityEvent("security.bot_check_failed", {}, "denied");
    throw refuse();
  }
}

/* ---------------- Fields a customer may never send ---------------- */

const FINANCIAL = /^(price|unit_?price|prices|total|sub_?total|amount|amount_?paid|paid|discount|discount_?(amount|percent)|percent|tax|vat|delivery_?fee|installation_?fee|fee|payment_?status|status|order_?status|stock|available|availability|balance|refund|line_?total|currency)$/i;

/** Names of money or status fields found in an order request (top level, customer and cart lines). */
export function financialFields(body: unknown): string[] {
  const found = new Set<string>();
  const scan = (o: unknown) => {
    if (!o || typeof o !== "object" || Array.isArray(o)) return;
    for (const k of Object.keys(o)) if (FINANCIAL.test(k)) found.add(k.slice(0, 40));
  };
  scan(body);
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    scan(b.customer);
    if (Array.isArray(b.items)) for (const it of b.items.slice(0, 20)) scan(it);
  }
  return [...found];
}

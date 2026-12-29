import type pg from "pg";
import { requestId } from "./guard.ts";
import { one } from "./db.ts";
import type { Role } from "./domain.ts";

/** Who did something. Written into every history row. */
export type Actor = { type: "staff" | "customer" | "system"; id?: string; name: string; role?: Role; ip?: string };

export const SYSTEM: Actor = { type: "system", name: "System" };

export async function orderHistory(
  c: pg.PoolClient,
  orderId: string,
  h: { field: "order" | "payment" | "delivery" | "installation" | "event"; from?: string | null; to?: string | null; action: string; customerMessage?: string | null },
  actor: Actor,
): Promise<number> {
  const r = await one<{ id: number }>(
    c,
    `insert into order_status_history (order_id, field, from_status, to_status, action, customer_message, actor_type, actor_id, actor_name)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [orderId, h.field, h.from ?? null, h.to ?? null, h.action, h.customerMessage ?? null, actor.type, actor.id ?? null, actor.name],
  );
  return r!.id;
}

export async function bookingHistory(
  c: pg.PoolClient,
  bookingId: string,
  h: { field: "booking" | "appointment" | "technician" | "event"; from?: string | null; to?: string | null; action: string; customerMessage?: string | null },
  actor: Actor,
): Promise<number> {
  const r = await one<{ id: number }>(
    c,
    `insert into booking_status_history (booking_id, field, from_status, to_status, action, customer_message, actor_type, actor_id, actor_name)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [bookingId, h.field, h.from ?? null, h.to ?? null, h.action, h.customerMessage ?? null, actor.type, actor.id ?? null, actor.name],
  );
  return r!.id;
}

export async function activity(
  c: pg.PoolClient | pg.Pool,
  actor: Actor,
  action: string,
  entity?: { type: "order" | "booking" | "customer" | "email" | "staff"; id?: string; ref?: string },
  detail?: Record<string, unknown>,
  outcome: "success" | "failure" | "denied" = "success",
) {
  await c.query(
    `insert into activity_log (actor_type, actor_id, actor_name, action, entity_type, entity_id, entity_ref, detail, ip, request_id, outcome)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [actor.type, actor.id ?? null, actor.name, action, entity?.type ?? null, entity?.id ?? null, entity?.ref ?? null, detail ? JSON.stringify(detail) : null, actor.ip ?? null, requestId(), outcome],
  );
}

export async function adminNotify(
  c: pg.PoolClient,
  n: { type: string; title: string; lines: string[]; href: string; orderId?: string; bookingId?: string; dedupeKey?: string },
) {
  await c.query(
    `insert into admin_notifications (type, title, lines, href, order_id, booking_id, dedupe_key) values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (dedupe_key) do nothing`,
    [n.type, n.title, JSON.stringify(n.lines), n.href, n.orderId ?? null, n.bookingId ?? null, n.dedupeKey ?? null],
  );
}

/** Finds the customer by email, or creates them. Existing details are never overwritten from a public form. */
export async function customerFor(c: pg.PoolClient, x: { name: string; email: string; phone: string; county?: string; town?: string }): Promise<string> {
  const r = await one<{ id: string }>(
    c,
    `insert into customers (name, email, phone, county, town) values ($1, lower($2), $3, $4, $5)
     on conflict ((lower(email))) do update set updated_at = now() returning id`,
    [x.name, x.email, x.phone, x.county ?? null, x.town ?? null],
  );
  return r!.id;
}

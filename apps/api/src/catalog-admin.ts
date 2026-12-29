import { z } from "zod";
import { one, pool, q, tx } from "./db.ts";
import { activity, type Actor } from "./records.ts";
import { bad, notFound } from "./util.ts";

/*
 * Catalogue changes by administrators. The route checks the role (manage_prices /
 * manage_discounts) and a recent sign-in first. Every change is recorded with the
 * old and new values. Existing orders keep the prices they were placed at.
 */

type Staff = Actor & { id: string };

export const priceChangeInput = z.strictObject({
  price: z.number().int("Prices are whole shillings").min(0).max(10_000_000),
  reason: z.string().trim().min(5, "Give a reason for the change").max(300),
});

export async function changePrice(staff: Staff, slug: string, input: z.infer<typeof priceChangeInput>) {
  return tx(async (c) => {
    const p = await one<{ price: number; name: string }>(c, `select price, name from products where slug = $1 for update`, [slug]);
    if (!p) throw notFound("Product not found");
    if (p.price === input.price) throw bad("That is already the price.");
    await c.query(`update products set price = $2, updated_at = now() where slug = $1`, [slug, input.price]);
    await c.query(`insert into product_price_history (product_slug, old_price, new_price, reason, changed_by) values ($1,$2,$3,$4,$5)`, [slug, p.price, input.price, input.reason, staff.id]);
    await activity(c, staff, "product.price_changed", undefined, { product: slug, from: p.price, to: input.price, reason: input.reason });
    return { slug, from: p.price, to: input.price };
  });
}

export const couponInput = z.strictObject({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/, "Use 3 to 30 letters, numbers or dashes"),
  description: z.string().trim().min(3).max(200),
  kind: z.enum(["percent", "fixed"]),
  value: z.number().int().positive(),
  maxDiscount: z.number().int().positive().optional(),
  minSubtotal: z.number().int().min(0).default(0),
  eligibleProducts: z.array(z.string().regex(/^[a-z0-9-]{2,60}$/)).min(1).max(50).optional(),
  startsAt: z.iso.datetime().optional(),
  endsAt: z.iso.datetime().optional(),
  maxUses: z.number().int().positive().optional(),
  perCustomerLimit: z.number().int().positive().optional(),
  allowFree: z.boolean().default(false),
}).refine((x) => x.kind !== "percent" || x.value <= 100, "A percentage cannot be above 100");

export async function createCoupon(staff: Staff, x: z.infer<typeof couponInput>) {
  if (x.eligibleProducts) {
    const found = await q<{ slug: string }>(pool, `select slug from products where slug = any($1)`, [x.eligibleProducts]);
    if (found.length !== new Set(x.eligibleProducts).size) throw bad("One of the products does not exist.");
  }
  try {
    await pool.query(
      `insert into coupons (code, description, kind, value, max_discount, min_subtotal, eligible_products, starts_at, ends_at, max_uses, per_customer_limit, allow_free, created_by)
       values ($1,$2,$3,$4,$5,$6,$7, coalesce($8::timestamptz, now()), $9,$10,$11,$12,$13)`,
      [x.code, x.description, x.kind, x.value, x.maxDiscount ?? null, x.minSubtotal, x.eligibleProducts ?? null, x.startsAt ?? null, x.endsAt ?? null, x.maxUses ?? null, x.perCustomerLimit ?? null, x.allowFree, staff.id],
    );
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23505") throw bad("A promo code with that name already exists.");
    if (code === "23514") throw bad("Those promo code settings are not allowed (check the dates and amounts).");
    throw e;
  }
  await activity(pool, staff, "coupon.created", undefined, { code: x.code, kind: x.kind, value: x.value, maxUses: x.maxUses ?? null, allowFree: x.allowFree });
  return { code: x.code };
}

export async function setCouponActive(staff: Staff, code: string, active: boolean) {
  const r = await one<{ code: string }>(pool, `update coupons set active = $2 where code = $1 returning code`, [code.toUpperCase(), active]);
  if (!r) throw notFound("Promo code not found");
  await activity(pool, staff, active ? "coupon.enabled" : "coupon.disabled", undefined, { code: r.code });
}

export const listCoupons = () =>
  q(pool, `select code, description, kind, value, max_discount, min_subtotal, eligible_products, starts_at, ends_at, max_uses, per_customer_limit, uses, allow_free, active, created_at from coupons order by created_at desc`);

export const priceHistory = () =>
  q(pool, `select h.product_slug, h.old_price, h.new_price, h.reason, h.created_at, s.name as changed_by from product_price_history h join staff_users s on s.id = h.changed_by order by h.id desc limit 200`);

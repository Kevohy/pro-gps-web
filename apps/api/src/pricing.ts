import type pg from "pg";
import { one, q } from "./db.ts";
import { bad, conflict } from "./util.ts";

/*
 * The one place an order's money is worked out. Everything comes from the database:
 * product prices, options, stock, delivery and installation charges, promo codes.
 * The browser sends only what was chosen (product, option, quantity, promo code).
 * All amounts are whole Kenyan shillings (integers); no floating point.
 */

export type CartItem = { slug: string; qty: number; optionId?: string };
export type PricedLine = {
  slug: string; optionId: string | null; name: string; sku: string; optionLabel: string | null;
  qty: number; unit: number; total: number; installIncluded: boolean;
};
export type Priced = {
  lines: PricedLine[];
  subtotal: number;
  deliveryFee: number;
  installationFee: number;
  discount: number;
  total: number;
  coupon: { code: string; description: string } | null;
};

const COUPON_INVALID = "This promo code is not valid for this order.";

/** Prices a cart. With `lock`, also locks the promo code row so two orders cannot use its last redemption. */
export async function priceCart(
  c: pg.PoolClient,
  items: CartItem[],
  couponCode: string | undefined,
  opts: { lock: boolean; customerId?: string },
): Promise<Priced> {
  const slugs = [...new Set(items.map((i) => i.slug))];
  const products = await q<{ slug: string; name: string; sku: string; price: number; active: boolean; max_qty: number; install_included: boolean }>(
    c, `select slug, name, sku, price, active, max_qty, install_included from products where slug = any($1)`, [slugs]);
  const options = await q<{ product_slug: string; option_id: string; label: string; price_delta: number; active: boolean }>(
    c, `select product_slug, option_id, label, price_delta, active from product_options where product_slug = any($1)`, [slugs]);

  const seen = new Set<string>();
  const perProduct = new Map<string, number>();
  const lines = items.map((it): PricedLine => {
    const p = products.find((x) => x.slug === it.slug);
    if (!p || !p.active) throw bad("One of the products in your cart is no longer available. Please review your cart.", "unknown_product");
    const opts = options.filter((o) => o.product_slug === p.slug && o.active);
    const opt = it.optionId ? opts.find((o) => o.option_id === it.optionId) : undefined;
    if (opts.length && !opt) throw bad(`Choose an option for ${p.name}.`, "option_required");
    if (!opts.length && it.optionId) throw bad(`${p.name} has no options.`, "unknown_option");
    const key = `${p.slug}:${opt?.option_id ?? ""}`;
    if (seen.has(key)) throw bad("The same product appears twice in your cart.", "duplicate_line");
    seen.add(key);
    // The limit applies to the product as a whole, whatever options are chosen.
    const qtyForProduct = (perProduct.get(p.slug) ?? 0) + it.qty;
    perProduct.set(p.slug, qtyForProduct);
    if (qtyForProduct > p.max_qty) throw bad(`You can order up to ${p.max_qty} of ${p.name} online. Contact us for larger orders.`, "qty");
    const unit = p.price + (opt?.price_delta ?? 0);
    return {
      slug: p.slug, optionId: opt?.option_id ?? null, name: p.name,
      sku: opt ? `${p.sku}-${opt.option_id.toUpperCase()}` : p.sku, optionLabel: opt?.label ?? null,
      qty: it.qty, unit, total: unit * it.qty, installIncluded: p.install_included,
    };
  });

  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  // Delivery and installation are confirmed with the customer before payment; nothing is charged online yet.
  const deliveryFee = 0;
  const installationFee = 0;

  let discount = 0;
  let coupon: Priced["coupon"] = null;
  if (couponCode) {
    const code = couponCode.trim().toUpperCase();
    const cp = await one<{
      code: string; description: string; kind: "percent" | "fixed"; value: number; max_discount: number | null; min_subtotal: number;
      eligible_products: string[] | null; starts_at: Date; ends_at: Date | null; max_uses: number | null; per_customer_limit: number | null;
      uses: number; allow_free: boolean; active: boolean; in_window: boolean;
      // Dates are checked by the database clock only (one clock, no drift between servers).
    }>(c, `select *, (starts_at <= statement_timestamp() and (ends_at is null or ends_at > statement_timestamp())) as in_window from coupons where code = $1 ${opts.lock ? "for update" : ""}`, [code]);
    if (!cp || !cp.active || !cp.in_window) throw bad(COUPON_INVALID, "coupon_invalid");
    if (cp.max_uses !== null && cp.uses >= cp.max_uses) throw bad(COUPON_INVALID, "coupon_invalid");
    if (subtotal < cp.min_subtotal) throw bad(COUPON_INVALID, "coupon_invalid");
    if (opts.customerId && cp.per_customer_limit !== null) {
      const used = await one<{ n: number }>(c, `select count(*)::int as n from coupon_redemptions where coupon_code = $1 and customer_id = $2 and released_at is null`, [code, opts.customerId]);
      if (used!.n >= cp.per_customer_limit) throw bad(COUPON_INVALID, "coupon_invalid");
    }
    const eligible = lines.filter((l) => !cp.eligible_products || cp.eligible_products.includes(l.slug)).reduce((s, l) => s + l.total, 0);
    if (eligible === 0) throw bad(COUPON_INVALID, "coupon_invalid");
    // Percentages round down to whole shillings, in the customer's favour never beyond the rules.
    discount = cp.kind === "percent" ? Math.floor((eligible * cp.value) / 100) : cp.value;
    if (cp.max_discount !== null) discount = Math.min(discount, cp.max_discount);
    discount = Math.min(discount, eligible);
    // Never below zero, and never free unless the code was explicitly set up to allow it.
    if (!cp.allow_free) discount = Math.min(discount, subtotal - 1);
    if (discount <= 0) throw bad(COUPON_INVALID, "coupon_invalid");
    coupon = { code: cp.code, description: cp.description };
  }

  const total = subtotal + deliveryFee + installationFee - discount;
  if (total < 0) throw conflict("This order could not be priced. Please contact us.");
  return { lines, subtotal, deliveryFee, installationFee, discount, total, coupon };
}

/** Takes stock for tracked products, only if enough is left. Runs inside the order's transaction. */
export async function takeStock(c: pg.PoolClient, lines: PricedLine[]) {
  const byProduct = new Map<string, number>();
  for (const l of lines) byProduct.set(l.slug, (byProduct.get(l.slug) ?? 0) + l.qty);
  for (const [slug, qty] of [...byProduct].sort()) {
    const r = await c.query(`update products set stock = stock - $2, updated_at = now() where slug = $1 and stock is not null and stock >= $2`, [slug, qty]);
    if (r.rowCount === 0) {
      const p = await one<{ stock: number | null; name: string }>(c, `select stock, name from products where slug = $1`, [slug]);
      if (p && p.stock !== null) throw conflict(p.stock > 0 ? `Only ${p.stock} ${p.name} left. Please reduce the quantity.` : `${p.name} is out of stock.`, "out_of_stock");
    }
  }
}

/** Gives stock back when an order is cancelled. */
export async function returnStock(c: pg.PoolClient, orderId: string) {
  await c.query(
    `update products p set stock = p.stock + i.qty, updated_at = now()
       from (select product_slug, sum(qty)::int as qty from order_items where order_id = $1 group by product_slug) i
      where p.slug = i.product_slug and p.stock is not null`,
    [orderId],
  );
}

import { products } from "@/lib/shop/products";
import type { CartLine, Product } from "@/lib/shop/types";

/*
 * The only way pages read product data. Today it reads the static catalogue;
 * later these functions can call the inventory API without page changes.
 */

/** Products in display order: most popular first. */
export const allProducts = (): Product[] => [...products].sort((a, b) => a.rank - b.rank);

export const getProduct = (slug: string): Product | undefined => products.find((p) => p.slug === slug);

export const relatedProducts = (p: Product): Product[] => allProducts().filter((o) => o.slug !== p.slug);

export const formatKsh = (n: number) => `KSh ${n.toLocaleString("en-KE")}`;

export const canBuy = (p: Product) => p.price !== undefined && p.availability !== "out" && p.availability !== "on-request";

export const linePrice = (line: CartLine) => {
  const p = getProduct(line.slug);
  if (!p || p.price === undefined) return 0;
  const opt = p.options?.find((o) => o.id === line.optionId);
  return p.price + (opt?.delta ?? 0);
};

export function cartTotals(lines: CartLine[]) {
  const subtotal = lines.reduce((s, l) => s + linePrice(l) * l.qty, 0);
  const items = lines.reduce((s, l) => s + l.qty, 0);
  const all = lines.map((l) => getProduct(l.slug)).filter((p): p is Product => !!p);
  const freeInstall = all.length > 0 && all.every((p) => p.category === "vehicle" && !p.demo);
  const hasDemo = all.some((p) => p.demo);
  return { subtotal, items, freeInstall, hasDemo };
}

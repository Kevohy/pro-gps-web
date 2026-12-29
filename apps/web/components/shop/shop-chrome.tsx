"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ShoppingBag, X } from "lucide-react";
import { cartTotals } from "@/lib/shop/catalog";
import { shop, useShop } from "@/lib/shop/store";
import { CartItem, CartSummaryLines } from "@/components/shop/cart-items";
import { trapTab } from "@/lib/shop/focus-trap";

/** Slide-out cart, short notices and the comparison tray. Mounted once in the root layout. */
export function ShopChrome() {
  // Not on the admin console: staff have no cart, and on its own address /shop does not exist.
  if (usePathname()?.startsWith("/admin")) return null;
  return (
    <>
      <CartDrawer />
      <Notice />
    </>
  );
}

function CartDrawer() {
  const { cart, drawer } = useShop();
  const close = () => shop.openCart(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const { subtotal, items, freeInstall } = cartTotals(cart);

  useEffect(() => {
    if (!drawer) return;
    opener.current = document.activeElement;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") shop.openCart(false);
      trapTab(e, dialogRef.current);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, [drawer]);

  return (
    <div className={`fixed inset-0 z-[70] ${drawer ? "visible" : "invisible"}`} aria-hidden={!drawer}>
      <div className={`absolute inset-0 bg-navy/50 transition-opacity duration-200 ${drawer ? "opacity-100" : "opacity-0"}`} onClick={close} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-title"
        ref={dialogRef}
        inert={!drawer}
        className={`absolute inset-y-0 right-0 flex w-[min(100vw,440px)] flex-col bg-page shadow-2xl transition-transform duration-300 ease-out motion-reduce:transition-none ${
          drawer ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 id="cart-title" className="text-lg font-semibold text-ink">
            Your cart {items > 0 && <span className="font-normal text-muted">({items})</span>}
          </h2>
          <button ref={closeRef} type="button" onClick={close} aria-label="Close cart" className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-ink hover:bg-surface">
            <X size={22} aria-hidden />
          </button>
        </div>

        {cart.length ? (
          <>
            <ul className="flex-1 divide-y divide-line overflow-y-auto px-5">
              {cart.map((l) => (
                <li key={`${l.slug}-${l.optionId ?? ""}`} className="py-4">
                  <CartItem line={l} onNavigate={close} />
                </li>
              ))}
            </ul>
            <div className="border-t border-line bg-surface px-5 pb-5 pt-4">
              <CartSummaryLines subtotal={subtotal} freeInstall={freeInstall} />
              <div className="mt-4 grid gap-2">
                <Link href="/checkout" onClick={close} className="btn btn-primary rounded-xl">
                  Proceed to checkout
                </Link>
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/cart" onClick={close} className="btn btn-secondary min-h-11 rounded-xl text-sm">
                    View cart
                  </Link>
                  <button type="button" onClick={close} className="btn btn-secondary min-h-11 rounded-xl text-sm">
                    Keep shopping
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-accent">
              <ShoppingBag size={28} aria-hidden />
            </span>
            <p className="mt-4 text-lg font-semibold text-ink">Your cart is empty</p>
            <p className="mt-1 text-sm text-copy">Browse trackers, SIM cards and accessories in the shop.</p>
            <Link href="/shop" onClick={close} className="btn btn-primary mt-5 rounded-xl">
              Go to the shop
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

/** Toast for cart, wishlist and comparison actions, also read by screen readers. */
function Notice() {
  const { notice, drawer } = useShop();
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => {
    if (!notice) return;
    queueMicrotask(() => setShown(notice.id));
    const t = setTimeout(() => setShown(null), 2600);
    return () => clearTimeout(t);
  }, [notice]);
  const visible = !!notice && shown === notice.id && !drawer;
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[68px] z-[80] flex justify-center px-4 lg:top-[84px]">
      <p
        className={`rounded-full bg-inverse px-4 py-2.5 text-sm font-medium text-white shadow-lg transition-all duration-200 ${
          visible ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
        }`}
      >
        {notice?.text}
      </p>
    </div>
  );
}

/** Cart button for the site header, with the item count. */
export function HeaderCart() {
  const { cart } = useShop();
  const n = cart.reduce((s, l) => s + l.qty, 0);
  return (
    <button
      type="button"
      onClick={() => shop.openCart(true)}
      aria-label={n ? `Open cart, ${n} ${n === 1 ? "item" : "items"}` : "Open cart, empty"}
      className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-surface"
    >
      <ShoppingBag size={22} aria-hidden />
      {n > 0 && (
        <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-navy ring-2 ring-page">
          {n > 99 ? "99+" : n}
        </span>
      )}
    </button>
  );
}

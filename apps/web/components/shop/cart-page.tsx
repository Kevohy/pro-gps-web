"use client";

import Link from "next/link";
import { ArrowLeft, Lock, ShoppingBag } from "lucide-react";
import { cartTotals } from "@/lib/shop/catalog";
import { useHydrated, useShop } from "@/lib/shop/store";
import { CartItem, CartSummaryLines } from "@/components/shop/cart-items";
import { PreviewNotice } from "@/components/shop/shop-shell";

export function CartPageView() {
  const ready = useHydrated();
  const { cart } = useShop();
  const { subtotal, freeInstall, hasDemo } = cartTotals(cart);

  if (!ready) return <CartSkeleton />;

  if (!cart.length)
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand-50 text-accent">
          <ShoppingBag size={28} aria-hidden />
        </span>
        <h2 className="mt-4 text-xl font-semibold text-ink">Your cart is empty</h2>
        <p className="mt-1 text-copy">Find a tracker, SIM card or accessory in the shop.</p>
        <Link href="/shop" className="btn btn-primary mt-6 rounded-xl">Go to the shop</Link>
      </div>
    );

  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 min-[400px]:px-5 sm:px-8 sm:py-10 lg:grid-cols-[1fr_380px] lg:gap-10">
      <section aria-labelledby="cart-items-title" className="min-w-0">
        <h2 id="cart-items-title" className="sr-only">Items</h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-panel px-4 sm:px-6">
          {cart.map((l) => (
            <li key={`${l.slug}-${l.optionId ?? ""}`} className="py-5">
              <CartItem line={l} large />
            </li>
          ))}
        </ul>
        <Link href="/shop" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent hover:underline">
          <ArrowLeft size={16} aria-hidden /> Continue shopping
        </Link>
      </section>

      <aside aria-labelledby="summary-title" className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
          <h2 id="summary-title" className="text-lg font-semibold text-ink">Order summary</h2>
          <div className="mt-4">
            <CartSummaryLines subtotal={subtotal} freeInstall={freeInstall} />
          </div>
          <Link href="/checkout" className="btn btn-primary mt-5 w-full rounded-xl">Proceed to checkout</Link>
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted">
            <Lock size={13} aria-hidden /> No payment is taken in this preview
          </p>
        </div>
        {hasDemo && (
          <div className="mt-3">
            <PreviewNotice>Your cart includes items with demonstration prices.</PreviewNotice>
          </div>
        )}
      </aside>
    </div>
  );
}

function CartSkeleton() {
  return (
    <div className="mx-auto grid max-w-7xl animate-pulse gap-6 px-4 py-6 sm:px-8 sm:py-10 lg:grid-cols-[1fr_380px]" aria-busy="true" aria-label="Loading your cart">
      <div className="space-y-4 rounded-2xl border border-line p-5">
        {[0, 1].map((i) => (
          <div key={i} className="flex gap-4">
            <div className="h-24 w-24 rounded-xl bg-surface" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-surface" />
              <div className="h-3 w-1/3 rounded bg-surface" />
              <div className="h-10 w-32 rounded-xl bg-surface" />
            </div>
          </div>
        ))}
      </div>
      <div className="h-64 rounded-2xl bg-surface" />
    </div>
  );
}

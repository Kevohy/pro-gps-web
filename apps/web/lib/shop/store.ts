"use client";

import { useSyncExternalStore } from "react";
import { getProduct } from "@/lib/shop/catalog";
import type { CartLine } from "@/lib/shop/types";

/*
 * Browser-side shop state: cart, wishlist and comparison list.
 * Only product slugs, quantities and options are saved (localStorage), never
 * customer details. When the backend exists, swap persist()/load() for API calls.
 */

export const MAX_COMPARE = 3;
export const MAX_QTY = 20;

type State = {
  cart: CartLine[];
  wishlist: string[];
  compare: string[];
  drawer: boolean;
  /** Short message for the polite live region and toast. */
  notice: { id: number; text: string } | null;
};

const EMPTY: State = { cart: [], wishlist: [], compare: [], drawer: false, notice: null };
const KEY = "protrack-shop-v1";

let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function sanitise(raw: unknown): Pick<State, "cart" | "wishlist" | "compare"> {
  const r = (raw ?? {}) as Partial<State>;
  const slugs = (a: unknown) => (Array.isArray(a) ? a.filter((s): s is string => typeof s === "string" && !!getProduct(s)) : []);
  const cart = Array.isArray(r.cart)
    ? r.cart
        .filter((l): l is CartLine => !!l && typeof l.slug === "string" && !!getProduct(l.slug))
        .map((l) => ({ slug: l.slug, optionId: typeof l.optionId === "string" ? l.optionId : undefined, qty: Math.min(MAX_QTY, Math.max(1, Math.floor(Number(l.qty)) || 1)) }))
    : [];
  return { cart, wishlist: [...new Set(slugs(r.wishlist))], compare: [...new Set(slugs(r.compare))].slice(0, MAX_COMPARE) };
}

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    state = { ...EMPTY, ...sanitise(JSON.parse(localStorage.getItem(KEY) ?? "null")) };
  } catch {
    state = EMPTY;
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    try {
      state = { ...state, ...sanitise(JSON.parse(e.newValue ?? "null")) };
    } catch {
      return;
    }
    listeners.forEach((l) => l());
  });
}

function set(next: Partial<State>, notice?: string) {
  state = { ...state, ...next, ...(notice ? { notice: { id: Date.now(), text: notice } } : {}) };
  try {
    const { cart, wishlist, compare } = state;
    localStorage.setItem(KEY, JSON.stringify({ cart, wishlist, compare }));
  } catch {
    // Storage blocked: the shop still works for this page view.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

const snapshot = () => {
  load();
  return state;
};

export function useShop() {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}

const noop = () => () => {};
/** false during the server render and hydration, true once saved state is read. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

const name = (slug: string) => getProduct(slug)?.name ?? "Item";

export const shop = {
  add(slug: string, qty = 1, optionId?: string, openDrawer = true) {
    const i = state.cart.findIndex((l) => l.slug === slug && l.optionId === optionId);
    const cart = [...state.cart];
    if (i >= 0) cart[i] = { ...cart[i], qty: Math.min(MAX_QTY, cart[i].qty + qty) };
    else cart.push({ slug, qty: Math.min(MAX_QTY, qty), optionId });
    set({ cart, drawer: openDrawer }, `${name(slug)} added to your cart`);
  },
  setQty(slug: string, optionId: string | undefined, qty: number) {
    if (qty < 1) return shop.remove(slug, optionId);
    set({ cart: state.cart.map((l) => (l.slug === slug && l.optionId === optionId ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)) });
  },
  remove(slug: string, optionId?: string) {
    set({ cart: state.cart.filter((l) => !(l.slug === slug && l.optionId === optionId)) }, `${name(slug)} removed from your cart`);
  },
  clearCart() {
    set({ cart: [] });
  },
  toggleWish(slug: string) {
    const on = state.wishlist.includes(slug);
    set(
      { wishlist: on ? state.wishlist.filter((s) => s !== slug) : [...state.wishlist, slug] },
      on ? `${name(slug)} removed from your wishlist` : `${name(slug)} saved to your wishlist`,
    );
  },
  /** Returns false when the comparison list is already full. */
  toggleCompare(slug: string): boolean {
    if (state.compare.includes(slug)) {
      set({ compare: state.compare.filter((s) => s !== slug) }, `${name(slug)} removed from comparison`);
      return true;
    }
    if (state.compare.length >= MAX_COMPARE) {
      set({}, `You can compare up to ${MAX_COMPARE} products. Remove one first.`);
      return false;
    }
    set({ compare: [...state.compare, slug] }, `${name(slug)} added to comparison`);
    return true;
  },
  clearCompare() {
    set({ compare: [] });
  },
  openCart(open: boolean) {
    set({ drawer: open });
  },
};

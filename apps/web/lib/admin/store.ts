"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api, type ApiResult } from "@/lib/orders/service";
import type { ActionPayload, AdminSnapshot, BookingAction, OrderAction } from "@/lib/orders/types";

/*
 * Admin console data, straight from the database through the API.
 *  - One snapshot request loads everything the console shows.
 *  - A Server-Sent Events stream says when anything changed (from the website,
 *    another admin, or the email worker); the console then reloads the snapshot.
 *  - If the stream drops (offline, sleep, server restart), it reconnects with a
 *    growing delay and reloads the snapshot, so nothing missed is lost.
 *  - A slow timer also reloads every 60 seconds in case events are blocked.
 */

type State = { data: AdminSnapshot | null; error: string | null; signedOut: boolean; live: "connecting" | "live" | "offline"; loadedAt: number; reauth: boolean };

let state: State = { data: null, error: null, signedOut: false, live: "connecting", loadedAt: 0, reauth: false };
const listeners = new Set<() => void>();
const set = (s: Partial<State>) => {
  state = { ...state, ...s };
  for (const l of listeners) l();
};

let inflight: Promise<void> | null = null;
let again = false;

export function refresh(): Promise<void> {
  if (inflight) {
    again = true;
    return inflight;
  }
  inflight = (async () => {
    do {
      again = false;
      const r = await api<AdminSnapshot>("admin/snapshot");
      if (r.ok) set({ data: r.data, error: null, signedOut: false, loadedAt: Date.now() });
      else if (r.status === 401) set({ signedOut: true });
      else set({ error: r.message });
    } while (again);
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}

let users = 0;
let source: EventSource | null = null;
let retry = 1000;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let pollTimer: ReturnType<typeof setInterval> | undefined;

function connect() {
  source?.close();
  set({ live: "connecting" });
  const es = new EventSource("/api/admin/events");
  source = es;
  es.addEventListener("hello", () => {
    retry = 1000;
    set({ live: "live" });
    void refresh(); // catch up on anything missed while disconnected
  });
  es.addEventListener("change", () => void refresh());
  es.addEventListener("signed_out", () => {
    es.close();
    set({ signedOut: true, live: "offline" });
  });
  es.onerror = () => {
    es.close();
    if (source !== es) return;
    source = null;
    set({ live: "offline" });
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => users > 0 && connect(), retry);
    retry = Math.min(30_000, retry * 2);
  };
}

function start() {
  void refresh();
  connect();
  pollTimer = setInterval(() => void refresh(), 60_000);
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisible);
}
function stop() {
  source?.close();
  source = null;
  clearTimeout(retryTimer);
  clearInterval(pollTimer);
  window.removeEventListener("online", onOnline);
  document.removeEventListener("visibilitychange", onVisible);
}
const onOnline = () => {
  retry = 1000;
  connect();
};
const onVisible = () => {
  if (document.visibilityState === "visible") void refresh();
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The admin data, kept live. Null until the first load. */
export function useAdminState(): State {
  useEffect(() => {
    if (users++ === 0) start();
    return () => {
      if (--users === 0) stop();
    };
  }, []);
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export function useAdmin(): AdminSnapshot | null {
  return useAdminState().data;
}

/* Sensitive actions: the server answers reauth_required when the password was not confirmed recently. */
let reauthWaiter: ((ok: boolean) => void) | null = null;
export function finishReauth(ok: boolean) {
  const w = reauthWaiter;
  reauthWaiter = null;
  set({ reauth: false });
  w?.(ok);
}

async function after<T>(call: () => Promise<ApiResult<T>>): Promise<{ ok: true } | { ok: false; error: string }> {
  let res = await call();
  if (!res.ok && res.error === "reauth_required") {
    reauthWaiter?.(false);
    const confirmed = await new Promise<boolean>((resolve) => {
      reauthWaiter = resolve;
      set({ reauth: true });
    });
    if (!confirmed) return { ok: false, error: "Cancelled. Nothing was changed." };
    res = await call();
  }
  if (res.status === 401) set({ signedOut: true });
  await refresh();
  return res.ok ? { ok: true } : { ok: false, error: res.message };
}

export const adminService = {
  orderAction: (id: string, action: OrderAction, payload: ActionPayload = {}) => after(() => api(`admin/orders/${id}/actions`, { body: { action, payload } })),
  bookingAction: (id: string, action: BookingAction, payload: ActionPayload = {}) => after(() => api(`admin/bookings/${id}/actions`, { body: { action, payload } })),
  addCustomerNote: (customerId: string, text: string) => after(() => api(`admin/customers/${customerId}/notes`, { body: { text } })),
  markRead: (id: string) => after(() => api("admin/notifications/read", { body: { ids: [id] } })),
  markAllRead: () => after(() => api("admin/notifications/read", { body: { ids: "all" } })),
  resendEmail: (id: string) => after(() => api(`admin/emails/${id}/resend`, { body: {} })),
  async logout() {
    await api("admin/logout", { body: {} });
    set({ data: null, signedOut: true });
  },
};

/* ---------------- Local display preferences (no personal data) ---------------- */

export type Prefs = { sound: boolean; popups: boolean; types: Record<string, boolean> };
const PREFS_KEY = "protrack-admin-prefs-v1";
const defaultPrefs: Prefs = { sound: false, popups: true, types: {} };
let prefs: Prefs = defaultPrefs;
let prefsLoaded = false;
const prefListeners = new Set<() => void>();

function loadPrefs() {
  if (prefsLoaded || typeof window === "undefined") return;
  prefsLoaded = true;
  try {
    prefs = { ...defaultPrefs, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Prefs>) };
  } catch {
    prefs = defaultPrefs;
  }
}

export function setPrefs(p: Prefs) {
  prefs = p;
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {
    /* private mode */
  }
  for (const l of prefListeners) l();
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(
    (l) => {
      prefListeners.add(l);
      return () => prefListeners.delete(l);
    },
    () => {
      loadPrefs();
      return prefs;
    },
    () => defaultPrefs,
  );
}

export const notificationTypes: Record<string, string> = {
  new_order: "New orders",
  new_booking: "New bookings",
  order_cancelled: "Cancellation requests",
  email_failed: "Email failures",
};

/* ---------------- Staff look-ups for display (from the latest snapshot) ---------------- */

/** Name of a staff member by id, from the snapshot the page is showing. */
export const staffName = (id?: string | null) => (id ? state.data?.staff.find((s) => s.id === id)?.name : undefined);
/** Active technicians, from the snapshot the page is showing. */
export const technicians = () => state.data?.staff.filter((s) => s.role === "technician" && s.active) ?? [];

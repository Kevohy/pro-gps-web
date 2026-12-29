"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Bell, CalendarCheck, Check, CircleAlert, CircleCheck, CircleX, MessageCircle, PackageMinus, Undo2, Wrench, type LucideIcon, ChevronDown, ChevronRight, ExternalLink, LogOut, MailWarning, Menu, PanelLeftClose, PanelLeftOpen, Radio, Search, ShieldCheck, ShoppingCart, UserRound, Users, X } from "lucide-react";
import { adminNav, type NavGroup } from "@/components/admin/nav";
import { ReauthDialog } from "@/components/admin/reauth";
import { ThemeToggle } from "@/components/theme-toggle";
import { adminService, usePrefs, useAdminState } from "@/lib/admin/store";

import { relative } from "@/lib/orders/format";
import type { AdminNotification, AdminSnapshot } from "@/lib/orders/types";
import { trapTab } from "@/lib/shop/focus-trap";
import { siteUrl } from "@/lib/seo";

/* ---------------- sidebar state ---------------- */

const SIDEBAR_KEY = "protrack-admin-sidebar";
const sidebarListeners = new Set<() => void>();
const readCollapsed = () => {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === "1";
  } catch {
    return false;
  }
};
const setCollapsed = (v: boolean) => {
  try {
    localStorage.setItem(SIDEBAR_KEY, v ? "1" : "0");
  } catch {
    /* ignore */
  }
  sidebarListeners.forEach((l) => l());
};
const subscribeSidebar = (l: () => void) => {
  sidebarListeners.add(l);
  return () => sidebarListeners.delete(l);
};

/** Does a nav href match the current URL (path and, when given, its query)? */
function useActive() {
  const path = usePathname();
  const params = useSearchParams();
  return (href: string) => {
    const [p, q] = href.split("?");
    if (p === "/admin") return path === "/admin";
    if (!path.startsWith(p)) return false;
    if (!q) return [...params.keys()].filter((k) => k !== "page" && k !== "q").length === 0 || path !== p;
    const want = new URLSearchParams(q);
    return [...want.entries()].every(([k, v]) => params.get(k) === v);
  };
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const collapsed = useSyncExternalStore(subscribeSidebar, readCollapsed, () => false);
  const [mobile, setMobile] = useState(false);
  const path = usePathname();
  const router = useRouter();
  const admin = useAdminState();
  const state = admin.data;

  // The server ended the session (signed out, expired or account disabled): go to sign-in.
  useEffect(() => {
    if (admin.signedOut) router.replace(`/admin/login?next=${encodeURIComponent(path)}`);
  }, [admin.signedOut, path, router]);

  // Close the phone menu after navigating.
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setMobile(false);
  }

  return (
    <div className="min-h-screen bg-surface text-ink">
      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-line bg-panel transition-[width] duration-200 lg:flex ${collapsed ? "w-[72px]" : "w-64"}`}
        aria-label="Admin navigation"
      >
        <SidebarContent collapsed={collapsed} />
      </aside>

      {/* Phone and tablet drawer */}
      {mobile && <MobileNav onClose={() => setMobile(false)} />}

      <div className={`transition-[padding] duration-200 ${collapsed ? "lg:pl-[72px]" : "lg:pl-64"}`}>
        <TopBar state={state} live={admin.live} collapsed={collapsed} onMenu={() => setMobile(true)} />
        <main id="main" tabIndex={-1} className="mx-auto max-w-[1440px] px-4 pb-16 pt-5 focus:outline-none sm:px-6 lg:px-8">
          {admin.error && !state && (
            <p role="alert" className="mb-4 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger">
              {admin.error} The page will try again automatically.
            </p>
          )}
          {children}
        </main>
      </div>
      {state && <NewNotificationPopup state={state} />}
      {admin.reauth && <ReauthDialog />}
    </div>
  );
}

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link href="/admin" className="flex h-16 shrink-0 items-center gap-2.5 border-b border-line px-4">
      {collapsed ? (
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand text-sm font-black text-navy">P</span>
      ) : (
        <>
          <Image src="/logo.svg" alt="Protrack" width={118} height={26} className="h-6 w-auto" />
          <span className="rounded-md bg-surface px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-copy ring-1 ring-line">Admin</span>
        </>
      )}
    </Link>
  );
}

function SidebarContent({ collapsed, onNavigate }: { collapsed?: boolean; onNavigate?: () => void }) {
  const isActive = useActive();
  return (
    <>
      <Brand collapsed={collapsed} />
      <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Sections">
        <ul className="space-y-0.5">
          {adminNav.map((g) => (
            <NavItem key={g.label} group={g} collapsed={collapsed} isActive={isActive} onNavigate={onNavigate} />
          ))}
        </ul>
      </nav>
      <div className="border-t border-line p-3">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="mt-2 hidden min-h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-copy hover:bg-surface hover:text-ink lg:flex"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <PanelLeftOpen size={18} aria-hidden /> : <><PanelLeftClose size={18} aria-hidden /> Collapse</>}
        </button>
      </div>
    </>
  );
}

function NavItem({ group: g, collapsed, isActive, onNavigate }: { group: NavGroup; collapsed?: boolean; isActive: (h: string) => boolean; onNavigate?: () => void }) {
  const Icon = g.icon;
  const childActive = g.items?.some((i) => i.href && isActive(i.href)) ?? false;
  const [open, setOpen] = useState(childActive);
  const [wasActive, setWasActive] = useState(childActive);
  if (childActive !== wasActive) {
    setWasActive(childActive);
    if (childActive) setOpen(true);
  }
  const base = "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors";

  if (g.href) {
    const active = isActive(g.href);
    return (
      <li>
        <Link href={g.href} onClick={onNavigate} title={collapsed ? g.label : undefined} aria-current={active ? "page" : undefined} className={`${base} ${active ? "bg-brand-50 text-accent" : "text-copy hover:bg-surface hover:text-ink"} ${collapsed ? "justify-center px-0" : ""}`}>
          <Icon size={19} aria-hidden className="shrink-0" />
          {!collapsed && g.label}
          {collapsed && <span className="sr-only">{g.label}</span>}
        </Link>
      </li>
    );
  }
  const planned = g.items?.every((i) => !i.href);
  return (
    <li>
      <button
        type="button"
        onClick={() => (collapsed ? setCollapsed(false) : setOpen(!open))}
        aria-expanded={collapsed ? undefined : open}
        title={collapsed ? g.label : undefined}
        className={`${base} ${childActive ? "text-ink" : "text-copy hover:bg-surface hover:text-ink"} ${collapsed ? "justify-center px-0" : ""}`}
      >
        <Icon size={19} aria-hidden className={`shrink-0 ${childActive ? "text-accent" : ""}`} />
        {collapsed ? (
          <span className="sr-only">{g.label}</span>
        ) : (
          <>
            <span className="flex-1 text-left">{g.label}</span>
            {planned && <PlannedTag />}
            <ChevronDown size={16} aria-hidden className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
          </>
        )}
      </button>
      {!collapsed && open && (
        <ul className="mb-1 ml-[22px] mt-0.5 space-y-0.5 border-l border-line pl-3">
          {g.items!.map((i) =>
            i.href ? (
              <li key={i.label}>
                <Link href={i.href} onClick={onNavigate} aria-current={isActive(i.href) ? "page" : undefined} className={`flex min-h-9 items-center rounded-md px-2.5 text-[13px] transition-colors ${isActive(i.href) ? "bg-brand-50 font-semibold text-accent" : "text-copy hover:bg-surface hover:text-ink"}`}>
                  {i.label}
                </Link>
              </li>
            ) : (
              <li key={i.label} className="flex min-h-9 items-center justify-between gap-2 px-2.5 text-[13px] text-muted/80">
                {i.label}
                {!planned && <PlannedTag />}
              </li>
            ),
          )}
        </ul>
      )}
    </li>
  );
}

const PlannedTag = () => (
  <span className="shrink-0 rounded px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide text-muted ring-1 ring-line" title="Planned for a later phase">
    Planned
  </span>
);

function MobileNav({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab" && ref.current) trapTab(e, ref.current);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      opener?.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-[70] lg:hidden">
      <div className="absolute inset-0 bg-navy/50" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-label="Admin navigation" className="absolute inset-y-0 left-0 flex w-[min(85vw,300px)] flex-col bg-panel shadow-2xl">
        <button type="button" onClick={onClose} aria-label="Close menu" className="absolute right-2 top-3 grid h-10 w-10 place-items-center rounded-lg text-muted hover:bg-surface">
          <X size={20} aria-hidden />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  );
}

/* ---------------- top bar ---------------- */

function LiveBadge({ live }: { live: "connecting" | "live" | "offline" }) {
  const meta = {
    live: { label: "Live", cls: "bg-ok-bg text-ok", title: "Updates appear automatically" },
    connecting: { label: "Connecting", cls: "bg-info-bg text-info", title: "Connecting to live updates" },
    offline: { label: "Reconnecting", cls: "bg-warn-bg text-warn", title: "Live updates paused. Missed changes load when the connection returns." },
  }[live];
  return (
    <span title={meta.title} className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold uppercase tracking-wide md:inline-flex ${meta.cls}`}>
      <Radio size={13} aria-hidden /> {meta.label}
    </span>
  );
}

function TopBar({ state, live, collapsed, onMenu }: { state: AdminSnapshot | null; live: "connecting" | "live" | "offline"; collapsed: boolean; onMenu: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-panel/90 backdrop-blur">
      <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
        <button type="button" onClick={onMenu} aria-label="Open menu" className="grid h-10 w-10 place-items-center rounded-lg text-copy hover:bg-surface lg:hidden">
          <Menu size={21} aria-hidden />
        </button>
        <span className="sr-only">{collapsed ? "Sidebar collapsed" : ""}</span>
        <GlobalSearch state={state} />
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <LiveBadge live={live} />
          <ThemeToggle />
          <NotificationBell state={state} />
          <ProfileMenu state={state} />
        </div>
      </div>
    </header>
  );
}

type Hit = { kind: "order" | "customer" | "booking"; id: string; title: string; sub: string; href: string };

function GlobalSearch({ state }: { state: AdminSnapshot | null }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(0);
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hits = useMemo<Hit[]>(() => {
    const t = q.trim().toLowerCase();
    if (!state || t.length < 2) return [];
    const digits = t.replace(/\D/g, "");
    const has = (s?: string) => !!s && s.toLowerCase().includes(t);
    const phoneHas = (p: string) => digits.length >= 3 && p.replace(/\D/g, "").includes(digits);
    const orders = state.orders
      .filter((o) => has(o.number) || has(o.customer.name) || has(o.customer.email) || phoneHas(o.customer.phone) || o.items.some((i) => has(i.name)) || o.payment.records.some((r) => has(r.reference)))
      .slice(0, 5)
      .map<Hit>((o) => ({ kind: "order", id: o.id, title: o.number, sub: `${o.customer.name} · ${o.items[0]?.name}`, href: `/admin/orders/${o.id}` }));
    const customers = state.customers
      .filter((c) => has(c.name) || has(c.email) || phoneHas(c.phone))
      .slice(0, 3)
      .map<Hit>((c) => ({ kind: "customer", id: c.id, title: c.name, sub: c.phone, href: `/admin/customers/${c.id}` }));
    const bookings = state.bookings
      .filter((b) => has(b.number) || has(b.customer.name) || has(b.vehicle.reg))
      .slice(0, 3)
      .map<Hit>((b) => ({ kind: "booking", id: b.id, title: b.number, sub: `${b.customer.name} · ${b.product}`, href: `/admin/bookings?open=${b.id}` }));
    return [...orders, ...customers, ...bookings];
  }, [q, state]);

  const go = (h: Hit) => {
    setOpen(false);
    setQ("");
    router.push(h.href);
  };
  const icon = { order: ShoppingCart, customer: Users, booking: CalendarCheck };

  return (
    <div className="relative min-w-0 flex-1 sm:max-w-md">
      <label htmlFor="admin-search" className="sr-only">Search orders, customers and bookings</label>
      <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <input
        ref={input}
        id="admin-search"
        type="search"
        role="combobox"
        aria-expanded={open && hits.length > 0}
        aria-controls="admin-search-list"
        aria-activedescendant={open && hits[cursor] ? `hit-${hits[cursor].id}` : undefined}
        autoComplete="off"
        placeholder="Search orders, customers, phone…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
          setCursor(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setCursor((c) => Math.min(c + 1, hits.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setCursor((c) => Math.max(c - 1, 0));
          } else if (e.key === "Enter" && hits[cursor]) {
            e.preventDefault();
            go(hits[cursor]);
          } else if (e.key === "Escape") setOpen(false);
        }}
        className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:bg-panel focus:outline-none"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-line px-1.5 text-[11px] text-muted xl:block">Ctrl K</kbd>
      {open && q.trim().length >= 2 && (
        <ul id="admin-search-list" role="listbox" className="absolute left-0 right-0 top-12 z-50 max-h-[60vh] overflow-y-auto rounded-xl border border-line bg-panel p-1.5 shadow-xl sm:right-auto sm:w-[28rem]">
          {hits.length === 0 && <li className="px-3 py-4 text-sm text-copy">No matches for “{q.trim()}”.</li>}
          {hits.map((h, i) => {
            const Icon = icon[h.kind];
            return (
              <li key={h.kind + h.id} id={`hit-${h.id}`} role="option" aria-selected={i === cursor}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(h)} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left ${i === cursor ? "bg-surface" : ""}`}>
                  <Icon size={16} className="shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{h.title}</span>
                    <span className="block truncate text-xs text-copy">{h.sub}</span>
                  </span>
                  <span className="ml-auto text-[11px] capitalize text-muted">{h.kind}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function NotificationBell({ state }: { state: AdminSnapshot | null }) {
  const { open, setOpen, ref } = usePopover();
  const router = useRouter();
  const unread = state?.notifications.filter((n) => !n.read).length ?? 0;
  const list = state?.notifications.slice(0, 7) ?? [];
  const openItem = (n: AdminNotification) => {
    void adminService.markRead(n.id);
    setOpen(false);
    router.push(n.href);
  };
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
        className="relative grid h-10 w-10 place-items-center rounded-lg text-copy hover:bg-surface hover:text-ink"
      >
        <Bell size={20} aria-hidden />
        {unread > 0 && (
          <span className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-page ring-2 ring-panel">{unread > 99 ? "99+" : unread}</span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-16 z-50 overflow-hidden rounded-xl border border-line bg-panel shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold text-ink">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={() => void adminService.markAllRead()} className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline">
                <Check size={14} aria-hidden /> Mark all as read
              </button>
            )}
          </div>
          <ul className="max-h-[60vh] divide-y divide-line overflow-y-auto">
            {list.map((n) => (
              <li key={n.id}>
                <NotificationRow n={n} onOpen={() => openItem(n)} />
              </li>
            ))}
            {list.length === 0 && <li className="px-4 py-8 text-center text-sm text-copy">You&apos;re all caught up.</li>}
          </ul>
          <Link href="/admin/notifications" onClick={() => setOpen(false)} className="flex min-h-11 items-center justify-center gap-1 border-t border-line text-sm font-semibold text-accent hover:bg-surface">
            Open notification centre <ChevronRight size={15} aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}

const notifMeta: Record<string, { icon: LucideIcon; cls: string }> = {
  email_failed: { icon: MailWarning, cls: "bg-danger-bg text-danger" },
  new_order: { icon: ShoppingCart, cls: "bg-brand-50 text-accent" },
  new_booking: { icon: CalendarCheck, cls: "bg-info-bg text-info" },
  payment_received: { icon: CircleCheck, cls: "bg-ok-bg text-ok" },
  payment_failed: { icon: CircleAlert, cls: "bg-danger-bg text-danger" },
  order_cancelled: { icon: CircleX, cls: "bg-danger-bg text-danger" },
  refund_request: { icon: Undo2, cls: "bg-warn-bg text-warn" },
  upcoming_installation: { icon: Wrench, cls: "bg-progress-bg text-progress" },
  low_stock: { icon: PackageMinus, cls: "bg-warn-bg text-warn" },
  enquiry: { icon: MessageCircle, cls: "bg-info-bg text-info" },
};

export function NotifIcon({ type, size = 36 }: { type: AdminNotification["type"]; size?: number }) {
  const m = notifMeta[type] ?? notifMeta.enquiry;
  const Icon = m.icon;
  return (
    <span className={`grid shrink-0 place-items-center rounded-full ${m.cls}`} style={{ width: size, height: size }} aria-hidden>
      <Icon size={Math.round(size * 0.47)} />
    </span>
  );
}

export function NotificationRow({ n, onOpen }: { n: AdminNotification; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-surface ${n.read ? "" : "bg-brand-50/40"}`}>
      <NotifIcon type={n.type} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className={`text-sm ${n.read ? "font-medium text-ink" : "font-bold text-ink"}`}>{n.title}</span>
          {!n.read && <span className="h-2 w-2 rounded-full bg-brand" aria-label="Unread" />}
        </span>
        <span className="block text-xs leading-relaxed text-copy">{n.lines.join(" · ")}</span>
        <span className="mt-0.5 block text-[11px] text-muted">{relative(n.at)}</span>
      </span>
    </button>
  );
}

function ProfileMenu({ state }: { state: AdminSnapshot | null }) {
  const { open, setOpen, ref } = usePopover();
  const me = state?.me;
  if (!me) return <span className="h-8 w-8 rounded-full bg-surface" aria-hidden />;
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Profile: ${me.name}`} className="flex h-10 items-center gap-2 rounded-lg pl-1 pr-1 hover:bg-surface sm:pr-2">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-navy text-xs font-bold text-white">{me.initials}</span>
        <span className="hidden text-left leading-tight xl:block">
          <span className="block text-sm font-semibold text-ink">{me.name}</span>
          <span className="block text-[11px] text-copy">Administrator</span>
        </span>
        <ChevronDown size={15} className="hidden text-muted sm:block" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-72 overflow-hidden rounded-xl border border-line bg-panel shadow-xl">
          <div className="border-b border-line px-4 py-3">
            <p className="font-semibold text-ink">{me.name}</p>
            <p className="truncate text-xs text-copy">{me.email}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-xs text-copy">
              <UserRound size={13} aria-hidden /> Administrator
            </p>
          </div>
          <div className="p-2">
            <Link href="/admin/account" onClick={() => setOpen(false)} className="flex min-h-9 items-center gap-2 rounded-md px-2 text-sm text-ink hover:bg-surface">
              <ShieldCheck size={15} className="text-muted" aria-hidden /> My account and security
            </Link>
            {/* Full address: in production the console is on its own host, where /shop does not exist. */}
            <a href={process.env.NODE_ENV === "production" ? `${siteUrl}/shop` : "/shop"} target="_blank" rel="noopener" className="flex min-h-9 items-center gap-2 rounded-md px-2 text-sm text-ink hover:bg-surface">
              <ExternalLink size={15} className="text-muted" aria-hidden /> Open the public shop
            </a>
            <button type="button" onClick={() => void adminService.logout()} className="flex min-h-9 w-full items-center gap-2 rounded-md px-2 text-left text-sm text-ink hover:bg-surface">
              <LogOut size={15} className="text-muted" aria-hidden /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- live popup for new notifications ---------------- */

function beep() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.connect(g);
    g.connect(ctx.destination);
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    o.start();
    o.stop(ctx.currentTime + 0.4);
  } catch {
    /* sound is optional */
  }
}

/**
 * Shows a popup when a new notification arrives. New records reach this page
 * through the live event stream (see lib/admin/store.ts).
 */
function NewNotificationPopup({ state }: { state: AdminSnapshot }) {
  const prefs = usePrefs();
  const seen = useRef<Set<string> | null>(null);
  const [popup, setPopup] = useState<AdminNotification | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(state.notifications.map((n) => n.id));
      return;
    }
    const fresh = state.notifications.filter((n) => !seen.current!.has(n.id));
    fresh.forEach((n) => seen.current!.add(n.id));
    // When several arrive together (a new order and its low-stock alert), show the most important.
    const rank = ["new_order", "new_booking", "email_failed", "order_cancelled"];
    const show = fresh
      .filter((n) => !n.read && prefs.types[n.type] !== false)
      .sort((x, y) => (rank.indexOf(x.type) + 1 || 99) - (rank.indexOf(y.type) + 1 || 99))[0];
    if (!show) return;
    if (prefs.sound) beep();
    if (prefs.popups) queueMicrotask(() => setPopup(show));
  }, [state, prefs]);

  useEffect(() => {
    if (!popup) return;
    const t = setTimeout(() => setPopup(null), 10000);
    return () => clearTimeout(t);
  }, [popup]);

  if (!popup) return null;
  const isOrder = popup.href.startsWith("/admin/orders/");
  const isBooking = popup.href.startsWith("/admin/bookings");
  return (
    <div role="status" aria-live="polite" className="fixed bottom-4 left-4 right-4 z-[60] sm:left-auto sm:w-96">
      <div className="toast-in overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl ring-1 ring-brand/30">
        <div className="h-1 bg-brand" aria-hidden />
        <div className="flex gap-3 p-4">
          <NotifIcon type={popup.type} size={40} />
          <div className="min-w-0 flex-1">
            <p className="font-bold text-ink">{popup.title}</p>
            {popup.lines.map((l, i) => (
              <p key={i} className={`text-sm ${/\bPT-(ORD|BKG)-\d/.test(l) ? "font-mono font-semibold text-ink" : "text-copy"}`}>{l}</p>
            ))}
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  void adminService.markRead(popup.id);
                  setPopup(null);
                  router.push(popup.href);
                }}
                className="inline-flex min-h-10 items-center rounded-lg bg-brand px-3 text-sm font-semibold text-navy hover:bg-action-hover"
              >
                {isOrder ? "View Order" : isBooking ? "View Booking" : "View"}
              </button>
              <button type="button" onClick={() => setPopup(null)} className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-copy hover:bg-surface">
                Dismiss
              </button>
            </div>
          </div>
          <button type="button" onClick={() => setPopup(null)} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface">
            <X size={16} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- page frame ---------------- */

export function AdminPage({
  title,
  crumbs = [],
  description,
  actions,
  children,
}: {
  title: string;
  crumbs?: { name: string; href?: string }[];
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/admin" className="hover:text-accent">Admin</Link>
          </li>
          {crumbs.map((c) => (
            <li key={c.name} className="inline-flex items-center gap-1">
              <ChevronRight size={13} aria-hidden />
              {c.href ? <Link href={c.href} className="hover:text-accent">{c.name}</Link> : <span aria-current="page" className="text-copy">{c.name}</span>}
            </li>
          ))}
        </ol>
      </nav>
      <div className="mt-1.5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-ink">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-copy">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-5">{children}</div>
    </>
  );
}

export const card = "rounded-2xl border border-line bg-panel";

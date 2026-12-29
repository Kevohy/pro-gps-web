"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, List, Loader2, Lock, MapPin, Phone, Search, X, CalendarX2 } from "lucide-react";
import { adminService, staffName, technicians, useAdmin } from "@/lib/admin/store";
import { bookingActionLabels, bookingStatus, slots } from "@/lib/orders/status";
import { addDays, fmtDay, fmtDayShort, fmtDateTime, nairobiDay } from "@/lib/orders/format";
import type { AdminSnapshot, Booking, BookingAction, BookingStatus, SlotId } from "@/lib/orders/types";
import { AdminPage, card } from "@/components/admin/shell";
import { Select } from "@/components/admin/orders-list";
import { TechPicker, Timeline, technicianBusy } from "@/components/admin/order-detail";
import { EmailHistory } from "@/components/admin/email-history";
import { Dialog, Empty, Skeleton, StatusBadge, toneDot } from "@/components/orders/ui";
import { trapTab } from "@/lib/shop/focus-trap";

const groups: Record<string, { label: string; match: (b: Booking) => boolean }> = {
  pending: { label: "Pending bookings", match: (b) => b.status === "requested" || b.status === "awaiting_confirmation" },
  scheduled: { label: "Scheduled installations", match: (b) => ["confirmed", "technician_assigned", "rescheduled", "in_progress"].includes(b.status) },
  completed: { label: "Completed installations", match: (b) => b.status === "completed" },
};

const when = (b: Booking) => b.confirmed ?? b.preferred;
const slotOrder: SlotId[] = ["morning", "midday", "afternoon"];
const active = (b: Booking) => !["cancelled", "no_show", "completed"].includes(b.status);

export function Bookings() {
  const state = useAdmin();
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const view = params.get("view") === "calendar" ? "calendar" : "list";
  const status = params.get("status") ?? "";
  const tech = params.get("tech") ?? "";
  const open = params.get("open");
  const q = params.get("q") ?? "";

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const list = useMemo(() => {
    if (!state) return [];
    const t = q.trim().toLowerCase();
    return state.bookings
      .filter((b) => {
        if (status) {
          const g = groups[status];
          if (g ? !g.match(b) : b.status !== status) return false;
        }
        if (tech === "none" ? !!b.technicianId : tech && b.technicianId !== tech) return false;
        if (t && ![b.number, b.customer.name, b.customer.phone, b.vehicle.reg ?? "", b.address.town, b.product].join(" ").toLowerCase().includes(t)) return false;
        return true;
      })
      .sort((a, b) => (when(a).date + slotOrder.indexOf(when(a).slot)).localeCompare(when(b).date + slotOrder.indexOf(when(b).slot)));
  }, [state, status, tech, q]);

  const title = groups[status]?.label ?? (status ? `${bookingStatus[status as BookingStatus]?.label ?? ""} bookings` : view === "calendar" ? "Installation calendar" : "All bookings");
  const selected = state && open ? state.bookings.find((b) => b.id === open) : undefined;

  return (
    <AdminPage
      title={title}
      crumbs={[{ name: "Bookings", href: "/admin/bookings" }, { name: view === "calendar" ? "Calendar" : title }]}
      description={state ? `${list.length} ${list.length === 1 ? "booking" : "bookings"}` : "Loading…"}
      actions={
        <div className="inline-flex rounded-lg bg-surface p-1 ring-1 ring-line" role="group" aria-label="View">
          {(["list", "calendar"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => update({ view: v === "list" ? null : v })} className="inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-copy aria-pressed:bg-panel aria-pressed:text-ink aria-pressed:shadow-sm">
              {v === "list" ? <List size={15} aria-hidden /> : <CalendarDays size={15} aria-hidden />}
              {v === "list" ? "List" : "Calendar"}
            </button>
          ))}
        </div>
      }
    >
      <div className={`${card} grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_220px_220px]`}>
        <div className="relative sm:col-span-2 lg:col-span-1">
          <label htmlFor="bk-q" className="mb-1 block text-xs font-semibold text-copy">Search</label>
          <Search size={16} className="pointer-events-none absolute bottom-3 left-3 text-muted" aria-hidden />
          <input id="bk-q" type="search" defaultValue={q} key={q} placeholder="Booking number, name, phone, registration, town" onKeyDown={(e) => e.key === "Enter" && update({ q: (e.target as HTMLInputElement).value.trim() || null })} onBlur={(e) => e.target.value.trim() !== q && update({ q: e.target.value.trim() || null })} className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:bg-panel focus:outline-none" />
        </div>
        <Select id="bk-status" label="Status" value={status} onChange={(v) => update({ status: v || null })}>
          <option value="">Any status</option>
          <optgroup label="Groups">
            {Object.entries(groups).map(([k, g]) => (
              <option key={k} value={k}>{g.label}</option>
            ))}
          </optgroup>
          <optgroup label="Status">
            {(Object.keys(bookingStatus) as BookingStatus[]).map((s) => (
              <option key={s} value={s}>{bookingStatus[s].label}</option>
            ))}
          </optgroup>
        </Select>
        <Select id="bk-tech" label="Technician" value={tech} onChange={(v) => update({ tech: v || null })}>
          <option value="">All technicians</option>
          <option value="none">Not assigned</option>
          {technicians().map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </Select>
      </div>

      <div className="mt-4">
        {!state ? (
          <Skeleton className="h-96 rounded-2xl" />
        ) : view === "calendar" ? (
          <Calendar bookings={list} onOpen={(id) => update({ open: id })} />
        ) : (
          <BookingList bookings={list} onOpen={(id) => update({ open: id })} />
        )}
      </div>

      {state && selected && <BookingDrawer state={state} booking={selected} onClose={() => update({ open: null })} />}
    </AdminPage>
  );
}

function BookingList({ bookings, onOpen }: { bookings: Booking[]; onOpen: (id: string) => void }) {
  if (!bookings.length)
    return (
      <div className={card}>
        <Empty icon={<CalendarX2 size={22} aria-hidden />} title="No bookings match" text="Try another status or technician." />
      </div>
    );
  return (
    <div className={`${card} overflow-hidden`}>
      <div className="relative hidden overflow-x-auto lg:block">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-surface text-left text-xs font-semibold text-muted">
            <tr>
              {["Booking", "Appointment", "Customer", "Vehicle", "Location", "Technician", "Status"].map((h) => (
                <th key={h} scope="col" className="whitespace-nowrap px-3 py-2.5 first:pl-4">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {bookings.map((b) => (
              <tr key={b.id} className="cursor-pointer hover:bg-surface" onClick={() => onOpen(b.id)}>
                <td className="px-3 py-2.5 pl-4">
                  <button type="button" onClick={(e) => { e.stopPropagation(); onOpen(b.id); }} className="font-mono font-semibold text-ink hover:text-accent">{b.number}</button>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-ink">
                  {fmtDayShort(when(b).date)}
                  <span className="block text-xs text-copy">{slots[when(b).slot].time}{!b.confirmed && " · preferred"}</span>
                </td>
                <td className="px-3 py-2.5 text-ink">{b.customer.name}<span className="block text-xs text-copy">{b.customer.phone}</span></td>
                <td className="px-3 py-2.5 text-ink">{b.vehicle.make} {b.vehicle.model}<span className="block font-mono text-xs text-copy">{b.vehicle.reg ?? "—"}</span></td>
                <td className="px-3 py-2.5 text-ink">{b.address.town}<span className="block text-xs text-copy">{b.address.county}</span></td>
                <td className="px-3 py-2.5 text-ink">{staffName(b.technicianId) || <span className="text-muted">Not assigned</span>}</td>
                <td className="px-3 py-2.5"><StatusBadge tone={bookingStatus[b.status].tone} label={bookingStatus[b.status].label} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line lg:hidden">
        {bookings.map((b) => (
          <li key={b.id}>
            <button type="button" onClick={() => onOpen(b.id)} className="block w-full px-4 py-3.5 text-left hover:bg-surface">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{b.customer.name}</span>
                  <span className="block text-xs text-copy">{b.product} · {b.address.town}</span>
                </span>
                <StatusBadge tone={bookingStatus[b.status].tone} label={bookingStatus[b.status].label} />
              </span>
              <span className="mt-1.5 block text-sm text-ink">{fmtDayShort(when(b).date)} · {slots[when(b).slot].time}</span>
              <span className="block text-xs text-copy">{staffName(b.technicianId) || "No technician yet"} · <span className="font-mono">{b.number}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------- calendar ---------------- */

type Mode = "month" | "week" | "day";

function Calendar({ bookings, onOpen }: { bookings: Booking[]; onOpen: (id: string) => void }) {
  const today = nairobiDay(new Date());
  const [mode, setMode] = useState<Mode>("week");
  const [anchor, setAnchor] = useState(today);
  const shown = bookings.filter((b) => b.status !== "cancelled");
  const byDay = useMemo(() => {
    const m = new Map<string, Booking[]>();
    shown.forEach((b) => m.set(when(b).date, [...(m.get(when(b).date) ?? []), b]));
    return m;
  }, [shown]);

  const dow = (d: string) => (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const weekStart = addDays(anchor, -dow(anchor));
  const monthStart = `${anchor.slice(0, 8)}01`;
  const gridStart = addDays(monthStart, -dow(monthStart));
  const monthLabel = new Intl.DateTimeFormat("en-KE", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${monthStart}T12:00:00Z`));

  const move = (dir: 1 | -1) => {
    if (mode === "day") setAnchor(addDays(anchor, dir));
    else if (mode === "week") setAnchor(addDays(anchor, 7 * dir));
    else {
      const d = new Date(`${monthStart}T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + dir);
      setAnchor(d.toISOString().slice(0, 10));
    }
  };
  const heading = mode === "month" ? monthLabel : mode === "week" ? `${fmtDayShort(weekStart)} – ${fmtDayShort(addDays(weekStart, 6))}` : fmtDay(anchor);

  const Chip = ({ b, compact }: { b: Booking; compact?: boolean }) => (
    <button type="button" onClick={() => onOpen(b.id)} className={`block w-full rounded-md border-l-[3px] bg-surface px-2 py-1 text-left text-xs hover:bg-brand-50 ${!b.confirmed ? "border-dashed" : ""}`} style={{ borderLeftColor: `var(--color-${bookingStatus[b.status].tone === "brand" ? "brand" : bookingStatus[b.status].tone === "neutral" ? "muted" : bookingStatus[b.status].tone})` }}>
      <span className="block truncate font-semibold text-ink">{compact ? b.customer.name.split(" ")[0] : b.customer.name}</span>
      {!compact && <span className="block truncate text-copy">{staffName(b.technicianId) || "No technician"} · {b.address.town}</span>}
      <span className="sr-only">{bookingStatus[b.status].label}</span>
    </button>
  );

  return (
    <div className={`${card} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => move(-1)} aria-label="Previous" className="grid h-9 w-9 place-items-center rounded-md ring-1 ring-line hover:ring-brand"><ChevronLeft size={17} aria-hidden /></button>
          <button type="button" onClick={() => move(1)} aria-label="Next" className="grid h-9 w-9 place-items-center rounded-md ring-1 ring-line hover:ring-brand"><ChevronRight size={17} aria-hidden /></button>
          <button type="button" onClick={() => setAnchor(today)} className="h-9 rounded-md px-3 text-sm font-semibold text-ink ring-1 ring-line hover:ring-brand">Today</button>
          <h2 className="ml-1 font-semibold text-ink" aria-live="polite">{heading}</h2>
        </div>
        <div className="inline-flex rounded-lg bg-surface p-1 ring-1 ring-line" role="group" aria-label="Calendar range">
          {(["month", "week", "day"] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className="h-8 rounded-md px-3 text-sm font-semibold capitalize text-copy aria-pressed:bg-panel aria-pressed:text-ink aria-pressed:shadow-sm">{m}</button>
          ))}
        </div>
      </div>

      {mode === "month" && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[640px] grid-cols-[repeat(7,minmax(0,1fr))] text-xs">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="border-b border-line bg-surface px-2 py-1.5 font-semibold text-muted">{d}</div>
            ))}
            {Array.from({ length: 42 }, (_, i) => addDays(gridStart, i)).map((d) => {
              const items = byDay.get(d) ?? [];
              const out = d.slice(0, 7) !== monthStart.slice(0, 7);
              return (
                <div key={d} className={`min-h-24 border-b border-r border-line p-1.5 ${out ? "bg-surface/50" : ""}`}>
                  <button type="button" onClick={() => { setAnchor(d); setMode("day"); }} className={`mb-1 grid h-6 w-6 place-items-center rounded-full text-xs font-semibold ${d === today ? "bg-brand text-navy" : out ? "text-muted" : "text-ink hover:bg-surface"}`} aria-label={`Open ${fmtDay(d)}`}>
                    {Number(d.slice(8))}
                  </button>
                  <div className="space-y-1">
                    {items.slice(0, 3).map((b) => <Chip key={b.id} b={b} compact />)}
                    {items.length > 3 && <button type="button" onClick={() => { setAnchor(d); setMode("day"); }} className="text-[11px] font-semibold text-accent">+{items.length - 3} more</button>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {mode === "week" && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[860px] grid-cols-[96px_repeat(7,minmax(0,1fr))] text-xs">
            <div className="border-b border-line bg-surface" />
            {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((d) => (
              <button key={d} type="button" onClick={() => { setAnchor(d); setMode("day"); }} className={`border-b border-l border-line px-2 py-1.5 text-left font-semibold ${d === today ? "bg-brand-50 text-accent" : "bg-surface text-muted"}`}>
                {fmtDayShort(d)}
              </button>
            ))}
            {slotOrder.map((s) => (
              <div key={s} className="contents">
                <div className="border-b border-line px-2 py-2 text-muted">
                  <span className="block font-semibold text-ink">{slots[s].label}</span>
                  {slots[s].time}
                </div>
                {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((d) => (
                  <div key={d} className="min-h-20 space-y-1 border-b border-l border-line p-1.5">
                    {(byDay.get(d) ?? []).filter((b) => when(b).slot === s).map((b) => <Chip key={b.id} b={b} />)}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === "day" && (
        <div className="overflow-x-auto">
          <div className="grid min-w-[640px] text-sm" style={{ gridTemplateColumns: `120px repeat(${technicians().length + 1}, minmax(0, 1fr))` }}>
            <div className="border-b border-line bg-surface" />
            {[...technicians().map((t) => t.name), "Not assigned"].map((n) => (
              <div key={n} className="border-b border-l border-line bg-surface px-3 py-2 text-xs font-semibold text-muted">{n}</div>
            ))}
            {slotOrder.map((s) => (
              <div key={s} className="contents">
                <div className="border-b border-line px-3 py-3 text-xs text-muted">
                  <span className="block font-semibold text-ink">{slots[s].label}</span>
                  {slots[s].time}
                </div>
                {[...technicians().map((t) => t.id), ""].map((tid) => {
                  const items = (byDay.get(anchor) ?? []).filter((b) => when(b).slot === s && (b.technicianId ?? "") === tid);
                  return (
                    <div key={tid || "none"} className="min-h-24 space-y-1 border-b border-l border-line p-1.5">
                      {items.map((b) => <Chip key={b.id} b={b} />)}
                      {tid && !items.some(active) && <p className="px-1 pt-1 text-[11px] text-ok">Free</p>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="border-t border-line px-4 py-2 text-[11px] text-muted">
        A dashed edge means the time is the customer&apos;s preference and not yet confirmed. Cancelled bookings are hidden. Times in Nairobi (EAT).
      </p>
    </div>
  );
}

/* ---------------- drawer ---------------- */

function BookingDrawer({ state, booking: b, onClose }: { state: AdminSnapshot; booking: Booking; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const [dialog, setDialog] = useState<BookingAction | null>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector("[data-dialog-open]")) return;
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab" && ref.current) trapTab(e, ref.current);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, []);

  const ap = when(b);
  const order = b.orderId ? state.orders.find((o) => o.id === b.orderId) : undefined;
  // The server decides which actions this person may take on this booking now.
  const acts = b.actions;
  const labels: Record<BookingAction, string> = { ...bookingActionLabels, assign_technician: b.technicianId ? "Change technician" : "Assign technician" };

  return (
    <div className="fixed inset-0 z-[65]">
      <div className="absolute inset-0 bg-navy/40" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="bk-title" className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col bg-panel shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="font-mono text-xs text-muted">{b.number}</p>
            <h2 id="bk-title" className="text-lg font-bold text-ink">{b.customer.name}</h2>
            <div className="mt-1"><StatusBadge tone={bookingStatus[b.status].tone} label={bookingStatus[b.status].label} /></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-lg text-muted hover:bg-surface"><X size={20} aria-hidden /></button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <div className="flex flex-wrap gap-2">
            {acts.map((a, i) => (
              <button key={a} type="button" onClick={() => setDialog(a)} className={`inline-flex h-10 items-center rounded-lg px-3.5 text-sm font-semibold ${i === 0 && a !== "add_note" ? "bg-brand text-navy hover:bg-action-hover" : a === "cancel" || a === "no_show" ? "border border-line text-danger hover:border-danger" : "border border-line text-ink hover:border-brand"}`}>
                {labels[a]}
              </button>
            ))}
          </div>
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Info k={b.confirmed ? "Appointment" : "Preferred time"} v={<>{fmtDay(ap.date)}<span className="block text-copy">{slots[ap.slot].label} · {slots[ap.slot].time}</span></>} />
            <Info k="Technician" v={staffName(b.technicianId) || "Not assigned"} />
            <Info k="Product" v={b.product} />
            <Info k="Vehicle" v={<>{b.vehicle.type} · {b.vehicle.make} {b.vehicle.model}<span className="block font-mono text-copy">{b.vehicle.reg ?? "Registration not given"}</span></>} />
            <Info k="Location" v={<span className="inline-flex gap-1.5"><MapPin size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden />{[b.address.place, b.address.town, b.address.county].filter(Boolean).join(", ")}</span>} />
            <Info k="Phone" v={<a href={`tel:${b.customer.phone}`} className="inline-flex items-center gap-1.5 text-accent hover:underline"><Phone size={14} aria-hidden />{b.customer.phone}</a>} />
            <Info k="Email" v={<a href={`mailto:${b.customer.email}`} className="break-all text-accent hover:underline">{b.customer.email}</a>} />
            <Info k="Service" v={b.service} />
            <Info k="Created" v={fmtDateTime(b.createdAt)} />
            <Info k="Order" v={order ? <Link href={`/admin/orders/${order.id}`} className="font-mono font-semibold text-accent hover:underline">{order.number}</Link> : "Standalone booking"} />
          </dl>
          {b.notes && <p className="rounded-lg bg-surface px-3 py-2 text-sm text-ink"><span className="font-semibold">Customer note:</span> {b.notes}</p>}
          <Link href={`/admin/customers/${b.customerId}`} className="inline-flex text-sm font-semibold text-accent hover:underline">Open customer profile</Link>
          <Timeline events={b.history} title="Booking history" />
          <EmailHistory emails={b.emails} canResend={state.me.permissions.capabilities.includes("resend_email")} />
        </div>
      </div>
      {dialog && <BookingDialog state={state} booking={b} action={dialog} label={labels[dialog]} onClose={() => setDialog(null)} />}
    </div>
  );
}

function Info({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted">{k}</dt>
      <dd className="mt-0.5 text-ink">{v}</dd>
    </div>
  );
}

function BookingDialog({ state, booking: b, action, label, onClose }: { state: AdminSnapshot; booking: Booking; action: BookingAction; label: string; onClose: () => void }) {
  const ap = when(b);
  const [date, setDate] = useState(ap.date);
  const [slot, setSlot] = useState<SlotId>(ap.slot);
  const [tech, setTech] = useState(b.technicianId ?? "");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const at = action === "reschedule" || action === "confirm" ? { date, slot } : ap;
  const checkTech = action === "assign_technician" ? tech : b.technicianId;
  const clash = checkTech && (action === "assign_technician" || action === "reschedule" || action === "confirm") ? technicianBusy(state, checkTech, at, b.id) : undefined;
  const field = "h-11 w-full rounded-lg border border-line bg-panel px-3 text-sm text-ink focus:border-brand focus:outline-none";

  const submit = async () => {
    setBusy(true);
    setError(null);
    const res = await adminService.bookingAction(b.id, action, {
      appointment: action === "reschedule" || action === "confirm" ? { date, slot } : undefined,
      technicianId: action === "assign_technician" ? tech || undefined : undefined,
      reason: action !== "add_note" ? text || undefined : undefined,
      note: action === "add_note" ? text || undefined : undefined,
    });
    setBusy(false);
    if (!res.ok) setError(res.error);
    else onClose();
  };

  return (
    <Dialog
      title={label}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary rounded-xl">Back</button>
          <button type="button" disabled={busy || !!clash} onClick={submit} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-60 ${action === "cancel" || action === "no_show" ? "bg-danger text-page" : "bg-brand text-navy hover:bg-action-hover"}`}>
            {busy && <Loader2 size={16} className="animate-spin" aria-hidden />}
            {label}
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        {(action === "reschedule" || action === "confirm") && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bd-date" className="mb-1.5 block text-xs font-semibold text-copy">Date</label>
              <input id="bd-date" type="date" min={nairobiDay(new Date())} value={date} onChange={(e) => setDate(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="bd-slot" className="mb-1.5 block text-xs font-semibold text-copy">Time</label>
              <select id="bd-slot" value={slot} onChange={(e) => setSlot(e.target.value as SlotId)} className={field}>
                {slotOrder.map((s) => (
                  <option key={s} value={s}>{slots[s].label} · {slots[s].time}</option>
                ))}
              </select>
            </div>
          </div>
        )}
        {action === "confirm" && <p className="text-copy">The customer is emailed the confirmed date and time.</p>}
        {action === "reschedule" && <p className="text-copy">The customer is emailed the new date and time.</p>}
        {action === "mark_awaiting" && <p className="text-copy">Shows the customer that the team is checking the request.</p>}
        {action === "resend_confirmation" && <p className="text-copy">Send the latest booking email to {b.customer.email} again.</p>}
        {action === "assign_technician" && <TechPicker state={state} value={tech} onChange={setTech} at={ap} exceptBooking={b.id} />}
        {clash && (
          <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2.5 text-danger">
            Double booking: {staffName(clash.technicianId)} already has {clash.number} at this time.
          </p>
        )}
        {(action === "cancel" || action === "no_show" || action === "reschedule" || action === "add_note") && (
          <div>
            <label htmlFor="bd-text" className="mb-1.5 block text-xs font-semibold text-copy">{action === "add_note" ? "Internal note" : action === "cancel" ? "Reason (required)" : "Reason (optional)"}</label>
            <textarea id="bd-text" value={text} onChange={(e) => setText(e.target.value)} className="min-h-24 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none" />
            {action === "add_note" && <p className="mt-1.5 flex items-center gap-1.5 text-xs text-copy"><Lock size={13} aria-hidden /> Staff only.</p>}
          </div>
        )}
        {action === "start" && <p className="text-copy">Mark that the technician has started work on site.</p>}
        {action === "complete" && <p className="text-copy">Close this installation as completed. A linked order moves to “Installation Completed”.</p>}
        {error && <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2.5 font-medium text-danger">{error}</p>}
      </div>
    </Dialog>
  );
}

export const bookingToneDot = (s: BookingStatus) => toneDot(bookingStatus[s].tone);

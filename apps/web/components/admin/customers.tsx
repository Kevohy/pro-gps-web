"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Lock, Mail, MapPin, Phone, Search, UserX, Users } from "lucide-react";
import { adminService, useAdmin } from "@/lib/admin/store";
import { bookingStatus, emailStatus, installationStatus, orderStatus, paymentStatus, slots } from "@/lib/orders/status";
import { fmtDate, fmtDateTime, fmtDayShort, ksh } from "@/lib/orders/format";
import type { AdminSnapshot, Customer } from "@/lib/orders/types";
import { AdminPage, card } from "@/components/admin/shell";
import { Empty, Skeleton, StatusBadge } from "@/components/orders/ui";

type Row = Customer & { orders: number; spent: number; last?: string; bookings: number };

/** Money actually received (payments minus refunds), from recorded payment evidence. */
const netPaid = (o: AdminSnapshot["orders"][number]) => o.payment.amountPaid - o.payment.amountRefunded;

function summarise(state: AdminSnapshot): Row[] {
  return state.customers.map((c) => {
    const os = state.orders.filter((o) => o.customerId === c.id);
    return {
      ...c,
      orders: os.length,
      spent: os.reduce((t, o) => t + netPaid(o), 0),
      last: os.map((o) => o.createdAt).sort().pop(),
      bookings: state.bookings.filter((b) => b.customerId === c.id).length,
    };
  });
}

export function CustomersList() {
  const state = useAdmin();
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const q = params.get("q") ?? "";
  const sort = params.get("sort") === "recent" ? "recent" : params.get("sort") === "value" ? "value" : "name";

  const rows = useMemo(() => {
    if (!state) return [];
    const t = q.trim().toLowerCase();
    const digits = t.replace(/\D/g, "");
    return summarise(state)
      .filter((c) => !t || c.name.toLowerCase().includes(t) || (c.email ?? "").toLowerCase().includes(t) || (digits.length >= 3 && c.phone.includes(digits)) || (c.town ?? "").toLowerCase().includes(t))
      .sort((a, b) => (sort === "recent" ? (b.last ?? b.createdAt).localeCompare(a.last ?? a.createdAt) : sort === "value" ? b.spent - a.spent : a.name.localeCompare(b.name)));
  }, [state, q, sort]);

  const set = (k: string, v: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  return (
    <AdminPage title={sort === "recent" ? "Recent customers" : "All customers"} crumbs={[{ name: "Customers", href: "/admin/customers" }, { name: sort === "recent" ? "Recent" : "All" }]} description={state ? `${rows.length} ${rows.length === 1 ? "customer" : "customers"}` : "Loading…"}>
      <div className={`${card} flex flex-col gap-2 p-3 sm:flex-row`}>
        <div className="relative flex-1">
          <label htmlFor="cu-q" className="sr-only">Search customers</label>
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <input id="cu-q" type="search" defaultValue={q} key={q} placeholder="Name, phone, email or town" onKeyDown={(e) => e.key === "Enter" && set("q", (e.target as HTMLInputElement).value.trim() || null)} onBlur={(e) => e.target.value.trim() !== q && set("q", e.target.value.trim() || null)} className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:bg-panel focus:outline-none" />
        </div>
        <label htmlFor="cu-sort" className="sr-only">Sort</label>
        <select id="cu-sort" value={sort} onChange={(e) => set("sort", e.target.value === "name" ? null : e.target.value)} className="h-10 rounded-lg border border-line bg-panel px-2.5 text-sm text-ink">
          <option value="name">Name A–Z</option>
          <option value="recent">Most recent order</option>
          <option value="value">Highest value</option>
        </select>
      </div>

      <div className={`${card} mt-4 overflow-hidden`}>
        {!state ? (
          <div className="space-y-2 p-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-11" />)}</div>
        ) : rows.length === 0 ? (
          <Empty icon={<UserX size={22} aria-hidden />} title="No customers match" text="Try another name or phone number." />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((c) => (
              <li key={c.id}>
                <Link href={`/admin/customers/${c.id}`} className="grid gap-1 px-4 py-3 hover:bg-surface sm:grid-cols-[1.4fr_1fr_0.8fr_0.8fr] sm:items-center sm:gap-4">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-xs font-bold text-copy ring-1 ring-line">{c.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-ink">{c.name}</span>
                      <span className="block truncate text-xs text-copy">{c.phone}{c.email ? ` · ${c.email}` : ""}</span>
                    </span>
                  </span>
                  <span className="text-sm text-copy">{[c.town, c.county].filter(Boolean).join(", ") || "—"}</span>
                  <span className="text-sm text-ink">{c.orders} {c.orders === 1 ? "order" : "orders"}{c.bookings ? ` · ${c.bookings} booking${c.bookings === 1 ? "" : "s"}` : ""}<span className="block text-xs text-copy">{c.last ? `Last ${fmtDate(c.last)}` : "No orders"}</span></span>
                  <span className="text-sm font-semibold tabular-nums text-ink sm:text-right">{ksh(c.spent)}<span className="block text-xs font-normal text-copy">paid in total</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminPage>
  );
}

const tabs = ["Orders", "Bookings", "Payments", "Installations", "Emails", "Notes"] as const;

export function CustomerProfile({ id }: { id: string }) {
  const state = useAdmin();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Orders");
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  if (!state) return <Skeleton className="h-96 rounded-2xl" />;
  const c = state.customers.find((x) => x.id === id);
  if (!c)
    return (
      <AdminPage title="Customer not found" crumbs={[{ name: "Customers", href: "/admin/customers" }, { name: "Not found" }]}>
        <div className={card}><Empty icon={<Users size={22} aria-hidden />} title="This customer doesn't exist" text="Check the link, or search the customer list." /></div>
      </AdminPage>
    );
  const orders = state.orders.filter((o) => o.customerId === c.id);
  const bookings = state.bookings.filter((b) => b.customerId === c.id);
  const payments = orders.flatMap((o) => o.payment.records.map((r) => ({ ...r, order: o }))).sort((a, b) => b.at.localeCompare(a.at));
  const installs = orders.filter((o) => o.installation.required);
  const emails = [...orders.flatMap((o) => o.emails), ...bookings.flatMap((b) => b.emails)]
    .filter((e, i, all) => e.audience === "customer" && all.findIndex((x) => x.id === e.id) === i)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const canNote = state.me.permissions.capabilities.includes("customer_note");
  const saveNote = async () => {
    if (!note.trim()) return;
    setNoteError(null);
    const r = await adminService.addCustomerNote(c.id, note.trim());
    if (r.ok) setNote("");
    else setNoteError(r.error);
  };
  const spent = orders.reduce((t, o) => t + netPaid(o), 0);
  const count: Record<(typeof tabs)[number], number> = { Orders: orders.length, Bookings: bookings.length, Payments: payments.length, Installations: installs.length, Emails: emails.length, Notes: c.notes.length };

  return (
    <AdminPage title={c.name} crumbs={[{ name: "Customers", href: "/admin/customers" }, { name: c.name }]} description={`Customer since ${fmtDate(c.createdAt)}`}>
      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-5">
          <section className={`${card} p-5`}>
            <ul className="space-y-2.5 text-sm">
              <li className="flex items-center gap-2.5"><Phone size={16} className="text-muted" aria-hidden /><a href={`tel:${c.phone}`} className="text-accent hover:underline">{c.phone}</a></li>
              <li className="flex items-center gap-2.5"><Mail size={16} className="text-muted" aria-hidden /><a href={`mailto:${c.email}`} className="truncate text-accent hover:underline">{c.email}</a></li>
              <li className="flex items-center gap-2.5"><MapPin size={16} className="text-muted" aria-hidden /><span className="text-ink">{[c.town, c.county].filter(Boolean).join(", ") || "—"}</span></li>
            </ul>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
              {[["Orders", orders.length], ["Paid", ksh(spent)], ["Bookings", bookings.length], ["Open orders", orders.filter((o) => !["completed", "cancelled", "returned"].includes(o.status)).length]].map(([k, v]) => (
                <div key={k as string}>
                  <dt className="text-xs text-muted">{k}</dt>
                  <dd className="text-lg font-bold tabular-nums text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>

        <section className={`${card} min-w-0 overflow-hidden`}>
          <div role="tablist" aria-label="Customer history" className="flex gap-1 overflow-x-auto border-b border-line px-3">
            {tabs.map((t) => (
              <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className="relative shrink-0 px-3 py-3 text-sm font-semibold text-copy aria-selected:text-ink">
                {t} <span className="ml-0.5 text-xs font-normal text-muted">{count[t]}</span>
                {tab === t && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-brand" aria-hidden />}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="divide-y divide-line">
            {tab === "Orders" && orders.map((o) => (
              <Link key={o.id} href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface">
                <span className="min-w-0"><span className="block font-mono text-sm font-semibold text-ink">{o.number}</span><span className="block truncate text-xs text-copy">{fmtDate(o.createdAt)} · {o.items.map((i) => i.name).join(", ")}</span></span>
                <span className="shrink-0 text-right"><span className="block text-sm font-semibold tabular-nums text-ink">{ksh(o.total)}</span><StatusBadge tone={orderStatus[o.status].tone} label={orderStatus[o.status].label} /></span>
              </Link>
            ))}
            {tab === "Bookings" && bookings.map((b) => (
              <Link key={b.id} href={`/admin/bookings?open=${b.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface">
                <span><span className="block font-mono text-sm font-semibold text-ink">{b.number}</span><span className="block text-xs text-copy">{fmtDayShort((b.confirmed ?? b.preferred).date)} · {slots[(b.confirmed ?? b.preferred).slot].time} · {b.product}</span></span>
                <StatusBadge tone={bookingStatus[b.status].tone} label={bookingStatus[b.status].label} />
              </Link>
            ))}
            {tab === "Payments" && payments.map((p) => (
              <Link key={p.id} href={`/admin/orders/${p.order.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface">
                <span><span className="block text-sm font-semibold tabular-nums text-ink">{p.kind === "refund" ? "Refund " : ""}{ksh(p.amount)}</span><span className="block text-xs text-copy">{p.order.number} · <span className="font-mono">{p.reference}</span> · {fmtDateTime(p.at)}</span></span>
                <StatusBadge tone={paymentStatus[p.order.payment.status].tone} label={paymentStatus[p.order.payment.status].label} />
              </Link>
            ))}
            {tab === "Installations" && installs.map((o) => (
              <Link key={o.id} href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface">
                <span><span className="block text-sm font-semibold text-ink">{bookings.find((b) => b.id === o.installation.bookingId)?.vehicle.make ?? "Vehicle to confirm"} {bookings.find((b) => b.id === o.installation.bookingId)?.vehicle.model ?? ""}</span><span className="block text-xs text-copy">{o.number} · {o.installation.confirmed ? fmtDayShort(o.installation.confirmed.date) : "not scheduled"}</span></span>
                <StatusBadge tone={installationStatus[o.installation.status].tone} label={installationStatus[o.installation.status].label} />
              </Link>
            ))}
            {tab === "Emails" && emails.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0"><span className="block truncate text-sm font-semibold text-ink">{m.subject}</span><span className="block text-xs text-copy">{m.recipient} · {fmtDateTime(m.createdAt)}</span></span>
                <StatusBadge tone={emailStatus[m.status].tone} label={emailStatus[m.status].label} />
              </div>
            ))}
            {tab === "Notes" && (
              <div className="space-y-4 p-4">
                {canNote && <form onSubmit={(e) => { e.preventDefault(); void saveNote(); }}>
                  <label htmlFor="cu-note" className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-copy"><Lock size={13} aria-hidden /> New internal note (staff only)</label>
                  <textarea id="cu-note" value={note} onChange={(e) => setNote(e.target.value)} className="min-h-20 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none" />
                  <button type="submit" disabled={!note.trim()} className="mt-2 inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-semibold text-navy disabled:opacity-50">Add note</button>
                  {noteError && <p role="alert" className="mt-2 text-sm text-danger">{noteError}</p>}
                </form>}
                <ul className="space-y-2">
                  {c.notes.length === 0 && <li className="text-sm text-copy">No notes yet. Notes are staff only and never shown to the customer.</li>}
                  {c.notes.map((n) => (
                    <li key={n.id} className="rounded-lg bg-warn-bg/60 px-3 py-2 text-sm"><p className="text-ink">{n.text}</p><p className="mt-0.5 text-xs text-copy">{n.by} · {fmtDateTime(n.at)}</p></li>
                  ))}
                </ul>
              </div>
            )}
            {tab !== "Notes" && count[tab] === 0 && <p className="px-4 py-10 text-center text-sm text-copy">Nothing here yet.</p>}
          </div>
        </section>
      </div>
    </AdminPage>
  );
}

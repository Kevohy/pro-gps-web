"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, CalendarClock, CircleDollarSign, Clock, MailWarning, ShoppingCart, Wrench, XCircle, CheckCircle2, CalendarCheck, Inbox, Activity, ChevronRight } from "lucide-react";
import { useAdmin } from "@/lib/admin/store";
import { bookingStatus, emailStatus, orderStatus, paymentStatus, slots, type Tone } from "@/lib/orders/status";
import { fmtDay, fmtDayShort, ksh, nairobiDay, relative } from "@/lib/orders/format";
import type { AdminSnapshot, OrderStatus } from "@/lib/orders/types";
import { AdminPage, card } from "@/components/admin/shell";
import { BarList, TrendChart } from "@/components/admin/charts";
import { DateRangeSelect, daysIn, previousRange, rangeFor, type Range } from "@/components/admin/date-range";
import { Skeleton, StatusBadge, toneDot } from "@/components/orders/ui";

const inRange = (iso: string | undefined, r: { from: string; to: string }) => {
  if (!iso) return false;
  const d = nairobiDay(iso);
  return d >= r.from && d <= r.to;
};

export function Dashboard() {
  const state = useAdmin();
  const [range, setRange] = useState<Range>(() => rangeFor("30d"));

  return (
    <AdminPage
      title="Dashboard"
      description="Business activity at a glance, live from the database."
      actions={<DateRangeSelect value={range} onChange={setRange} />}
    >
      {state ? <Overview state={state} range={range} /> : <DashboardSkeleton />}
    </AdminPage>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading dashboard">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl xl:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

function Overview({ state, range }: { state: AdminSnapshot; range: Range }) {
  const staffName = (id?: string) => state.staff.find((x) => x.id === id)?.name;
  const today = nairobiDay(new Date());
  const monthStart = `${today.slice(0, 8)}01`;
  const q = `from=${range.from}&to=${range.to}`;

  const m = useMemo(() => {
    const { orders, bookings } = state;
    const inR = orders.filter((o) => inRange(o.createdAt, range));
    const prev = previousRange(range);
    // Revenue = verified payments recorded by staff, minus refunds, by the day they were recorded.
    const money = orders.flatMap((o) => o.payment.records.map((r) => ({ at: r.at, value: r.kind === "refund" ? -r.amount : r.amount })));
    const paidIn = (r: { from: string; to: string }) => money.filter((x) => inRange(x.at, r)).reduce((t, x) => t + x.value, 0);
    const days = daysIn(range);
    const revenueByDay = days.map((day) => ({ day, value: Math.max(0, money.filter((x) => nairobiDay(x.at) === day).reduce((t, x) => t + x.value, 0)) }));
    const ordersByDay = days.map((day) => ({ day, value: orders.filter((o) => nairobiDay(o.createdAt) === day).length }));
    const bookingsByDay = days.map((day) => ({ day, value: bookings.filter((b) => nairobiDay(b.createdAt) === day).length }));
    const products = new Map<string, number>();
    inR.filter((o) => o.status !== "cancelled").forEach((o) => o.items.forEach((i) => products.set(i.name, (products.get(i.name) ?? 0) + i.qty)));
    const byStatus = new Map<OrderStatus, number>();
    inR.forEach((o) => byStatus.set(o.status, (byStatus.get(o.status) ?? 0) + 1));
    const revenue = paidIn(range);
    const prevRevenue = paidIn(prev);
    return {
      todayOrders: orders.filter((o) => nairobiDay(o.createdAt) === today).length,
      total: inR.length,
      prevTotal: orders.filter((o) => inRange(o.createdAt, prev)).length,
      newOrders: orders.filter((o) => o.status === "received" || o.status === "awaiting_confirmation").length,
      pendingPay: orders.filter((o) => ["unpaid", "pending", "partially_paid", "failed"].includes(o.payment.status) && !["cancelled", "returned"].includes(o.status)),
      todayRevenue: paidIn({ from: today, to: today }),
      monthRevenue: paidIn({ from: monthStart, to: today }),
      pendingBookings: bookings.filter((b) => b.status === "requested" || b.status === "awaiting_confirmation").length,
      scheduled: bookings.filter((b) => ["confirmed", "technician_assigned", "rescheduled"].includes(b.status) && (b.confirmed ?? b.preferred).date >= today),
      completed: inR.filter((o) => o.status === "completed").length,
      cancelled: inR.filter((o) => o.status === "cancelled").length,
      revenue,
      prevRevenue,
      revenueByDay,
      ordersByDay,
      bookingsByDay,
      products: [...products.entries()].sort((a, b) => b[1] - a[1]),
      byStatus: [...byStatus.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [state, range, today, monthStart]);

  const delta = (a: number, b: number) => (b === 0 ? null : Math.round(((a - b) / b) * 100));
  const revDelta = delta(m.revenue, m.prevRevenue);
  const ordDelta = delta(m.total, m.prevTotal);

  const kpis: { label: string; value: string; sub?: string; href: string; icon: React.ReactNode; tone?: Tone; delta?: number | null }[] = [
    { label: "Today's orders", value: String(m.todayOrders), href: `/admin/orders?from=${today}&to=${today}`, icon: <ShoppingCart size={17} aria-hidden /> },
    { label: "Total orders", value: String(m.total), sub: "In selected period", href: `/admin/orders?${q}`, icon: <Inbox size={17} aria-hidden />, delta: ordDelta },
    { label: "New orders", value: String(m.newOrders), sub: "Awaiting confirmation", href: "/admin/orders?status=new", icon: <Clock size={17} aria-hidden />, tone: m.newOrders ? "info" : undefined },
    { label: "Pending payments", value: String(m.pendingPay.length), sub: `${ksh(m.pendingPay.reduce((t, o) => t + o.total - o.payment.amountPaid, 0))} owed`, href: "/admin/orders?payment=pending", icon: <CircleDollarSign size={17} aria-hidden />, tone: m.pendingPay.length ? "warn" : undefined },
    { label: "Today's revenue", value: ksh(m.todayRevenue), sub: "Verified payments", href: `/admin/orders?payment=paid&from=${today}&to=${today}`, icon: <CircleDollarSign size={17} aria-hidden /> },
    { label: "Monthly revenue", value: ksh(m.monthRevenue), sub: "This month", href: `/admin/orders?payment=paid&from=${monthStart}&to=${today}`, icon: <CircleDollarSign size={17} aria-hidden /> },
    { label: "Pending bookings", value: String(m.pendingBookings), sub: "To confirm", href: "/admin/bookings?status=pending", icon: <CalendarClock size={17} aria-hidden />, tone: m.pendingBookings ? "warn" : undefined },
    { label: "Scheduled installations", value: String(m.scheduled.length), sub: "From today", href: "/admin/bookings?status=scheduled", icon: <Wrench size={17} aria-hidden /> },
    { label: "Completed orders", value: String(m.completed), sub: "In selected period", href: `/admin/orders?status=completed&${q}`, icon: <CheckCircle2 size={17} aria-hidden /> },
    { label: "Cancelled orders", value: String(m.cancelled), sub: "In selected period", href: `/admin/orders?status=cancelled&${q}`, icon: <XCircle size={17} aria-hidden /> },
  ];

  const recentOrders = state.orders.slice(0, 6);
  const newBookings = state.bookings.filter((b) => b.status === "requested" || b.status === "awaiting_confirmation").slice(0, 5);
  const payments = state.orders
    .flatMap((o) => o.payment.records.map((r) => ({ ...r, order: o })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 5);
  const upcoming = m.scheduled.slice().sort((a, b) => (a.confirmed ?? a.preferred).date.localeCompare((b.confirmed ?? b.preferred).date)).slice(0, 5);
  const emailProblems = [...state.orders.flatMap((o) => o.emails), ...state.bookings.flatMap((b) => b.emails)]
    .filter((e) => ["failed", "bounced", "complaint", "retrying"].includes(e.status))
    .filter((e, i, all) => all.findIndex((x) => x.id === e.id) === i)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const activity = state.orders
    .flatMap((o) => o.history.filter((e) => e.kind !== "note").map((e) => ({ ...e, order: o })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 8);

  return (
    <div className="space-y-5">
      {/* KPI cards */}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => (
          <li key={k.label}>
            <Link href={k.href} className={`group flex h-full flex-col rounded-2xl border border-line bg-panel p-4 transition-shadow hover:border-brand/50 hover:shadow-md`}>
              <span className="flex items-center justify-between gap-2 text-[13px] font-medium text-copy">
                {k.label}
                <span className={`grid h-7 w-7 place-items-center rounded-lg ${k.tone === "warn" ? "bg-warn-bg text-warn" : k.tone === "info" ? "bg-info-bg text-info" : "bg-surface text-muted"}`}>{k.icon}</span>
              </span>
              <span className="mt-2 text-[1.45rem] font-bold leading-none tracking-tight text-ink tabular-nums">{k.value}</span>
              <span className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                {k.delta != null && (
                  <span className={`inline-flex items-center font-semibold ${k.delta >= 0 ? "text-ok" : "text-danger"}`}>
                    {k.delta >= 0 ? <ArrowUpRight size={13} aria-hidden /> : <ArrowDownRight size={13} aria-hidden />}
                    {Math.abs(k.delta)}%
                  </span>
                )}
                {k.sub}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {/* Charts */}
      <div className="grid gap-5 xl:grid-cols-3">
        <section className={`${card} min-w-0 p-5 xl:col-span-2`} aria-labelledby="ch-rev">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="ch-rev" className="font-semibold text-ink">Revenue performance</h2>
              <p className="text-xs text-copy">Payments received per day</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-bold tabular-nums text-ink">{ksh(m.revenue)}</p>
              {revDelta != null && (
                <p className={`text-xs font-semibold ${revDelta >= 0 ? "text-ok" : "text-danger"}`}>
                  {revDelta >= 0 ? "▲" : "▼"} {Math.abs(revDelta)}% <span className="font-normal text-muted">vs previous period</span>
                </p>
              )}
            </div>
          </div>
          <div className="mt-4">
            <TrendChart data={m.revenueByDay} kind="area" color="var(--color-viz-1)" label="Revenue" format={ksh} height={240} />
          </div>
        </section>

        <section className={`${card} min-w-0 p-5`} aria-labelledby="ch-best">
          <h2 id="ch-best" className="font-semibold text-ink">Best-selling products</h2>
          <p className="mb-4 text-xs text-copy">Units ordered, excluding cancellations</p>
          <BarList rows={m.products.map(([name, v]) => ({ key: name, label: name, value: v }))} color="var(--color-viz-1)" format={(n) => `${n} units`} label="Units" />
        </section>

        <section className={`${card} min-w-0 p-5 xl:col-span-2`} aria-labelledby="ch-orders">
          <h2 id="ch-orders" className="font-semibold text-ink">Order trends</h2>
          <p className="mb-4 text-xs text-copy">Orders placed per day · {m.total} in total</p>
          <TrendChart data={m.ordersByDay} kind="bar" color="var(--color-viz-2)" label="Orders" format={(n) => `${n} order${n === 1 ? "" : "s"}`} />
        </section>

        <section className={`${card} min-w-0 p-5`} aria-labelledby="ch-status">
          <h2 id="ch-status" className="font-semibold text-ink">Orders by status</h2>
          <p className="mb-4 text-xs text-copy">Orders placed in this period, by current status</p>
          <BarList
            rows={m.byStatus.map(([s, v]) => ({ key: s, label: orderStatus[s].label, value: v, dot: toneDot(orderStatus[s].tone), href: `/admin/orders?status=${s}&${q}` }))}
            color="var(--color-viz-2)"
            format={(n) => String(n)}
            label="Orders"
          />
        </section>

        <section className={`${card} min-w-0 p-5 xl:col-span-3`} aria-labelledby="ch-book">
          <h2 id="ch-book" className="font-semibold text-ink">Booking activity</h2>
          <p className="mb-4 text-xs text-copy">Installation bookings created per day</p>
          <TrendChart data={m.bookingsByDay} kind="bar" color="var(--color-viz-3)" label="Bookings" format={(n) => `${n} booking${n === 1 ? "" : "s"}`} height={170} />
        </section>
      </div>

      {/* Lists */}
      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Recent orders" href="/admin/orders" icon={<ShoppingCart size={16} aria-hidden />} empty="No orders yet.">
          {recentOrders.map((o) => (
            <Row key={o.id} href={`/admin/orders/${o.id}`} title={o.number} sub={`${o.customer.name} · ${relative(o.createdAt)}`} right={<><span className="block text-sm font-semibold tabular-nums text-ink">{ksh(o.total)}</span><StatusBadge tone={orderStatus[o.status].tone} label={orderStatus[o.status].label} /></>} mono />
          ))}
        </Panel>
        <Panel title="New bookings" href="/admin/bookings?status=pending" icon={<CalendarCheck size={16} aria-hidden />} empty="No bookings waiting.">
          {newBookings.map((b) => (
            <Row key={b.id} href={`/admin/bookings?open=${b.id}`} title={b.customer.name} sub={`${b.product} · ${fmtDayShort(b.preferred.date)}, ${slots[b.preferred.slot].label.toLowerCase()}`} right={<StatusBadge tone={bookingStatus[b.status].tone} label={bookingStatus[b.status].label} />} />
          ))}
        </Panel>
        <Panel title="Recent payments" href="/admin/orders?payment=paid" icon={<CircleDollarSign size={16} aria-hidden />} empty="No payments recorded yet.">
          {payments.map((p) => (
            <Row key={p.id} href={`/admin/orders/${p.order.id}`} title={`${p.kind === "refund" ? "Refund " : ""}${ksh(p.amount)}`} sub={`${p.order.number} · ${p.reference} · ${relative(p.at)}`} right={<StatusBadge tone={paymentStatus[p.order.payment.status].tone} label={paymentStatus[p.order.payment.status].label} />} />
          ))}
        </Panel>
        <Panel title="Upcoming installations" href="/admin/bookings?view=calendar" icon={<Wrench size={16} aria-hidden />} empty="Nothing scheduled.">
          {upcoming.map((b) => {
            const ap = b.confirmed ?? b.preferred;
            return <Row key={b.id} href={`/admin/bookings?open=${b.id}`} title={`${fmtDay(ap.date).replace(/ \d{4}$/, "")}`} sub={`${slots[ap.slot].time} · ${b.customer.name} · ${b.address.town}`} right={b.technicianId ? <span className="text-xs text-copy">{staffName(b.technicianId)}</span> : undefined} />;
          })}
        </Panel>
        <Panel title="Email problems" href="/admin/communication?tab=failed" icon={<MailWarning size={16} aria-hidden />} empty="No failed or delayed emails.">
          {emailProblems.map((e) => (
            <Row key={e.id} href="/admin/communication?tab=failed" title={e.subject} sub={`${e.audience === "admin" ? "Admin" : "Customer"} · ${e.lastError ?? ""} · ${relative(e.updatedAt)}`} right={<StatusBadge tone={emailStatus[e.status].tone} label={emailStatus[e.status].label} />} />
          ))}
        </Panel>
        <Panel title="Recent activity" href="/admin/activity" icon={<Activity size={16} aria-hidden />} empty="No activity yet.">
          {activity.map((e) => (
            <Row key={e.id} href={`/admin/orders/${e.order.id}`} title={e.action} sub={`${e.order.number} · ${e.by} · ${relative(e.at)}`} />
          ))}
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, href, icon, children, empty, id, note }: { title: string; href?: string; icon: React.ReactNode; children: React.ReactNode; empty?: string; id?: string; note?: string }) {
  const items = Array.isArray(children) ? children.filter(Boolean) : children ? [children] : [];
  return (
    <section id={id} aria-label={title} className={`${card} flex scroll-mt-24 flex-col overflow-hidden`}>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 font-semibold text-ink">
          <span className="text-muted">{icon}</span>
          {title}
        </h2>
        {href && (
          <Link href={href} className="inline-flex items-center text-xs font-semibold text-accent hover:underline">
            View all <ChevronRight size={14} aria-hidden />
          </Link>
        )}
      </div>
      <div className="flex-1 divide-y divide-line">{items.length ? items : <p className="px-4 py-8 text-center text-sm text-copy">{empty}</p>}</div>
      {note && <p className="border-t border-line px-4 py-2 text-[11px] text-muted">{note}</p>}
    </section>
  );
}

function Row({ href, title, sub, right, mono }: { href: string; title: string; sub: string; right?: React.ReactNode; mono?: boolean }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-surface">
      <span className="min-w-0">
        <span className={`block truncate text-sm font-semibold text-ink ${mono ? "font-mono" : ""}`}>{title}</span>
        <span className="block truncate text-xs text-copy">{sub}</span>
      </span>
      {right && <span className="shrink-0 text-right">{right}</span>}
    </Link>
  );
}

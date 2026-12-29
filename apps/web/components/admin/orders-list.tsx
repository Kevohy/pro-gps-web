"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight, Columns3, Download, Printer, Search, SlidersHorizontal, X, Inbox } from "lucide-react";
import { useAdmin } from "@/lib/admin/store";
import { deliveryMethod, installationStatus, orderStatus, paymentMethod, paymentStatus } from "@/lib/orders/status";
import { fmtDateTime, ksh, nairobiDay } from "@/lib/orders/format";
import type { Order, OrderStatus, PaymentStatus } from "@/lib/orders/types";
import { AdminPage, card } from "@/components/admin/shell";
import { Empty, Skeleton, StatusBadge } from "@/components/orders/ui";

/* ---------------- columns ---------------- */

type Names = (id?: string) => string | undefined;
type Col = { id: string; label: string; cell: (o: Order, staffName: Names) => React.ReactNode; csv: (o: Order, staffName: Names) => string; align?: "right" };

const columns: Col[] = [
  { id: "number", label: "Order", cell: (o) => <span className="font-mono font-semibold">{o.number}</span>, csv: (o) => o.number },
  { id: "date", label: "Date and time", cell: (o) => <span className="whitespace-nowrap">{fmtDateTime(o.createdAt)}</span>, csv: (o) => fmtDateTime(o.createdAt) },
  { id: "customer", label: "Customer", cell: (o) => o.customer.name, csv: (o) => o.customer.name },
  { id: "phone", label: "Phone", cell: (o) => <span className="whitespace-nowrap tabular-nums">{o.customer.phone}</span>, csv: (o) => o.customer.phone },
  { id: "product", label: "Product", cell: (o) => o.items.map((i) => i.name).join(", "), csv: (o) => o.items.map((i) => i.name).join("; ") },
  { id: "qty", label: "Qty", cell: (o) => o.items.reduce((t, i) => t + i.qty, 0), csv: (o) => String(o.items.reduce((t, i) => t + i.qty, 0)), align: "right" },
  { id: "total", label: "Total", cell: (o) => <span className="whitespace-nowrap font-semibold tabular-nums">{ksh(o.total)}</span>, csv: (o) => String(o.total), align: "right" },
  { id: "method", label: "Payment method", cell: (o) => paymentMethod[o.payment.method], csv: (o) => paymentMethod[o.payment.method] },
  { id: "payment", label: "Payment", cell: (o) => <StatusBadge tone={paymentStatus[o.payment.status].tone} label={paymentStatus[o.payment.status].label} />, csv: (o) => paymentStatus[o.payment.status].label },
  { id: "status", label: "Order status", cell: (o) => <StatusBadge tone={orderStatus[o.status].tone} label={orderStatus[o.status].label} />, csv: (o) => orderStatus[o.status].label },
  { id: "delivery", label: "Delivery", cell: (o) => deliveryMethod[o.delivery.method], csv: (o) => deliveryMethod[o.delivery.method] },
  { id: "install", label: "Installation", cell: (o) => <StatusBadge tone={installationStatus[o.installation.status].tone} label={installationStatus[o.installation.status].label} />, csv: (o) => installationStatus[o.installation.status].label },
  { id: "staff", label: "Assigned to", cell: (o, staffName) => staffName(o.assignedTo) || <span className="text-muted">Unassigned</span>, csv: (o, staffName) => staffName(o.assignedTo) ?? "" },
];

const COLS_KEY = "protrack-admin-order-cols";
const defaultHidden = ["method", "delivery"];
const colListeners = new Set<() => void>();
const readHidden = () => {
  try {
    return localStorage.getItem(COLS_KEY) ?? defaultHidden.join(",");
  } catch {
    return defaultHidden.join(",");
  }
};
const writeHidden = (ids: string[]) => {
  try {
    localStorage.setItem(COLS_KEY, ids.join(","));
  } catch {
    /* ignore */
  }
  colListeners.forEach((l) => l());
};

/* ---------------- filters ---------------- */

const statusGroups: Record<string, { label: string; match: (o: Order) => boolean }> = {
  new: { label: "New orders", match: (o) => o.status === "received" || o.status === "awaiting_confirmation" },
  processing: { label: "Processing", match: (o) => ["confirmed", "processing", "ready_for_dispatch", "dispatched", "delivered", "installation_scheduled", "installation_completed"].includes(o.status) },
  returns: { label: "Returns and refunds", match: (o) => o.status === "returned" || o.payment.amountRefunded > 0 },
};

const titleFor = (status: string | null, payment: string | null) => {
  if (payment === "pending") return "Pending payments";
  if (status && statusGroups[status]) return statusGroups[status].label;
  if (status && status in orderStatus) return `${orderStatus[status as OrderStatus].label} orders`;
  return "All orders";
};

const sorts = {
  newest: { label: "Newest first", fn: (a: Order, b: Order) => b.createdAt.localeCompare(a.createdAt) },
  oldest: { label: "Oldest first", fn: (a: Order, b: Order) => a.createdAt.localeCompare(b.createdAt) },
  high: { label: "Total: high to low", fn: (a: Order, b: Order) => b.total - a.total },
  low: { label: "Total: low to high", fn: (a: Order, b: Order) => a.total - b.total },
  updated: { label: "Recently updated", fn: (a: Order, b: Order) => b.updatedAt.localeCompare(a.updatedAt) },
};
type SortId = keyof typeof sorts;

export function OrdersList() {
  const state = useAdmin();
  const staffName: Names = (id) => state?.staff.find((x) => x.id === id)?.name;
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const hiddenRaw = useSyncExternalStore((l) => (colListeners.add(l), () => colListeners.delete(l)), readHidden, () => defaultHidden.join(","));
  const hidden = hiddenRaw.split(",").filter(Boolean);
  const [colsOpen, setColsOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const status = params.get("status");
  const payment = params.get("payment");
  const product = params.get("product") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const q = params.get("q") ?? "";
  const sort = (params.get("sort") as SortId) in sorts ? (params.get("sort") as SortId) : "newest";
  const size = [10, 25, 50, 100].includes(Number(params.get("size"))) ? Number(params.get("size")) : 25;
  const page = Math.max(1, Number(params.get("page")) || 1);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in patch)) next.delete("page");
    router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const filtered = useMemo(() => {
    if (!state) return [];
    const t = q.trim().toLowerCase();
    const digits = t.replace(/\D/g, "");
    return state.orders
      .filter((o) => {
        if (status) {
          const g = statusGroups[status];
          if (g ? !g.match(o) : o.status !== status) return false;
        }
        if (payment === "pending" && !(["unpaid", "pending", "partially_paid", "failed"].includes(o.payment.status) && !["cancelled", "returned"].includes(o.status))) return false;
        if (payment && payment !== "pending" && o.payment.status !== payment) return false;
        if (product && !o.items.some((i) => i.slug === product)) return false;
        const paidAt = o.payment.records.filter((r) => r.kind === "payment").at(-1)?.at;
        const day = nairobiDay(payment === "paid" && paidAt ? paidAt : o.createdAt);
        if (from && day < from) return false;
        if (to && day > to) return false;
        if (t) {
          const hay = [o.number, o.customer.name, o.customer.email, ...o.payment.records.map((r) => r.reference), ...o.items.map((i) => i.name)].join(" ").toLowerCase();
          if (!hay.includes(t) && !(digits.length >= 3 && o.customer.phone.includes(digits))) return false;
        }
        return true;
      })
      .sort(sorts[sort].fn);
  }, [state, q, status, payment, product, from, to, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages);
  const rows = filtered.slice((current - 1) * size, current * size);
  const visible = columns.filter((c) => !hidden.includes(c.id));
  const products = state ? [...new Map(state.orders.flatMap((o) => o.items.map((i) => [i.slug, i.name] as const))).entries()] : [];
  const activeFilters = [status && ["status", titleFor(status, null)], payment && ["payment", payment === "pending" ? "Pending payments" : paymentStatus[payment as PaymentStatus]?.label], product && ["product", products.find((p) => p[0] === product)?.[1] ?? product], (from || to) && ["date", `${from || "…"} to ${to || "…"}`], q && ["q", `“${q}”`]].filter(Boolean) as [string, string][];

  const exportCsv = () => {
    const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    const head = [...columns.map((c) => c.label), "Email", "County", "Town", "Payment references"];
    const lines = filtered.map((o) => [...columns.map((c) => c.csv(o, staffName)), o.customer.email, o.address.county, o.address.town, o.payment.records.map((r) => r.reference).join(" ")].map(esc).join(","));
    const blob = new Blob(["\ufeff" + [head.map(esc).join(","), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `protrack-orders-${nairobiDay(new Date())}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <AdminPage
      title={titleFor(status, payment)}
      crumbs={[{ name: "Sales", href: "/admin/orders" }, { name: titleFor(status, payment) }]}
      description={state ? `${filtered.length} ${filtered.length === 1 ? "order" : "orders"}` : "Loading…"}
      actions={
        <>
          <button type="button" onClick={exportCsv} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-ink hover:border-brand" title="CSV file that opens in Excel">
            <Download size={16} aria-hidden /> Export CSV
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-ink hover:border-brand">
            <Printer size={16} aria-hidden /> Print
          </button>
        </>
      }
    >
      {/* Toolbar */}
      <div className={`${card} p-3`}>
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <label htmlFor="order-q" className="sr-only">Search orders</label>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              id="order-q"
              type="search"
              defaultValue={q}
              key={q}
              placeholder="Order number, name, phone, email, product or payment reference"
              onKeyDown={(e) => e.key === "Enter" && update({ q: (e.target as HTMLInputElement).value.trim() || null })}
              onBlur={(e) => e.target.value.trim() !== q && update({ q: e.target.value.trim() || null })}
              className="h-10 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted focus:border-brand focus:bg-panel focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:border-brand">
              <SlidersHorizontal size={16} aria-hidden /> Filters
              {activeFilters.length > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-bold text-navy">{activeFilters.length}</span>}
            </button>
            <label htmlFor="order-sort" className="sr-only">Sort</label>
            <select id="order-sort" value={sort} onChange={(e) => update({ sort: e.target.value === "newest" ? null : e.target.value })} className="h-10 rounded-lg border border-line bg-panel px-2.5 text-sm text-ink">
              {(Object.keys(sorts) as SortId[]).map((s) => (
                <option key={s} value={s}>{sorts[s].label}</option>
              ))}
            </select>
            <div className="relative hidden lg:block">
              <button type="button" onClick={() => setColsOpen(!colsOpen)} aria-expanded={colsOpen} className="inline-flex h-10 items-center gap-2 rounded-lg border border-line px-3 text-sm font-semibold text-ink hover:border-brand">
                <Columns3 size={16} aria-hidden /> Columns
              </button>
              {colsOpen && (
                <div className="absolute right-0 top-12 z-20 w-56 rounded-xl border border-line bg-panel p-2 shadow-xl">
                  <p className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Visible columns</p>
                  {columns.map((c) => (
                    <label key={c.id} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm text-ink hover:bg-surface">
                      <input
                        type="checkbox"
                        disabled={c.id === "number"}
                        checked={!hidden.includes(c.id)}
                        onChange={(e) => writeHidden(e.target.checked ? hidden.filter((h) => h !== c.id) : [...hidden, c.id])}
                        className="h-4 w-4 accent-[var(--color-brand)]"
                      />
                      {c.label}
                    </label>
                  ))}
                  <button type="button" onClick={() => writeHidden(defaultHidden)} className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-xs font-semibold text-accent hover:bg-surface">Reset columns</button>
                </div>
              )}
            </div>
          </div>
        </div>

        {filtersOpen && (
          <div className="mt-3 grid gap-3 border-t border-line pt-3 sm:grid-cols-2 lg:grid-cols-5">
            <Select id="f-status" label="Order status" value={status ?? ""} onChange={(v) => update({ status: v || null })}>
              <option value="">Any status</option>
              <optgroup label="Groups">
                {Object.entries(statusGroups).map(([k, g]) => (
                  <option key={k} value={k}>{g.label}</option>
                ))}
              </optgroup>
              <optgroup label="Status">
                {(Object.keys(orderStatus) as OrderStatus[]).map((s) => (
                  <option key={s} value={s}>{orderStatus[s].label}</option>
                ))}
              </optgroup>
            </Select>
            <Select id="f-pay" label="Payment" value={payment ?? ""} onChange={(v) => update({ payment: v || null })}>
              <option value="">Any payment</option>
              <option value="pending">Not fully paid (unpaid, pending, partly paid, failed)</option>
              {(Object.keys(paymentStatus) as PaymentStatus[]).map((s) => (
                <option key={s} value={s}>{paymentStatus[s].label}</option>
              ))}
            </Select>
            <Select id="f-prod" label="Product" value={product} onChange={(v) => update({ product: v || null })}>
              <option value="">Any product</option>
              {products.map(([slug, name]) => (
                <option key={slug} value={slug}>{name}</option>
              ))}
            </Select>
            <DateInput id="f-from" label="From" value={from} max={to || undefined} onChange={(v) => update({ from: v || null })} />
            <DateInput id="f-to" label="To" value={to} min={from || undefined} onChange={(v) => update({ to: v || null })} />
          </div>
        )}

        {activeFilters.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {activeFilters.map(([k, label]) => (
              <button key={k} type="button" onClick={() => update(k === "date" ? { from: null, to: null } : { [k]: null })} className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-surface px-3 text-xs font-semibold text-ink ring-1 ring-line hover:ring-brand">
                {label} <X size={13} aria-hidden />
                <span className="sr-only">Remove filter</span>
              </button>
            ))}
            <button type="button" onClick={() => router.replace(path)} className="text-xs font-semibold text-accent hover:underline">Clear all</button>
          </div>
        )}
      </div>

      {/* Results */}
      <div data-print-area className={`${card} mt-4 overflow-hidden`}>
        {!state ? (
          <div className="space-y-2 p-4" aria-busy="true">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} className="h-11" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <Empty icon={<Inbox size={22} aria-hidden />} title="No orders match" text="Try another search or remove a filter." action={<button type="button" onClick={() => router.replace(path)} className="text-sm font-semibold text-accent hover:underline">Clear filters</button>} />
        ) : (
          <>
            {/* Desktop table */}
            <div className="relative hidden overflow-x-auto lg:block">
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-surface text-left text-xs font-semibold text-muted">
                  <tr>
                    {visible.map((c) => (
                      <th key={c.id} scope="col" className={`whitespace-nowrap px-3 py-2.5 first:pl-4 ${c.align === "right" ? "text-right" : ""}`}>{c.label}</th>
                    ))}
                    <th scope="col" className="px-3 py-2.5 pr-4 text-right" data-print-hide>
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((o) => (
                    <tr key={o.id} className="group cursor-pointer hover:bg-surface" onClick={() => router.push(`/admin/orders/${o.id}`)}>
                      {visible.map((c) => (
                        <td key={c.id} className={`whitespace-nowrap px-3 py-2.5 text-ink first:pl-4 ${c.align === "right" ? "text-right" : ""} ${c.id === "product" ? "max-w-[220px] truncate" : ""}`}>
                          {c.id === "number" ? (
                            <Link href={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="font-mono font-semibold text-ink hover:text-accent">
                              {o.number}
                            </Link>
                          ) : (
                            c.cell(o, staffName)
                          )}
                        </td>
                      ))}
                      <td className="px-3 py-2.5 pr-4 text-right" data-print-hide>
                        <Link href={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="inline-flex min-h-8 items-center rounded-md px-2.5 text-xs font-semibold text-accent ring-1 ring-line hover:ring-brand">
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phone and tablet cards */}
            <ul className="divide-y divide-line lg:hidden">
              {rows.map((o) => (
                <li key={o.id}>
                  <Link href={`/admin/orders/${o.id}`} className="block px-4 py-3.5 hover:bg-surface">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block font-mono text-sm font-semibold text-ink">{o.number}</span>
                        <span className="block truncate text-sm text-ink">{o.customer.name}</span>
                        <span className="block truncate text-xs text-copy">{o.items.map((i) => (i.qty > 1 ? `${i.qty} × ${i.name}` : i.name)).join(", ")}</span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block font-semibold tabular-nums text-ink">{ksh(o.total)}</span>
                        <span className="block text-xs text-muted">{fmtDateTime(o.createdAt)}</span>
                      </span>
                    </span>
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      <StatusBadge tone={orderStatus[o.status].tone} label={orderStatus[o.status].label} />
                      <StatusBadge tone={paymentStatus[o.payment.status].tone} label={paymentStatus[o.payment.status].label} />
                      {o.installation.required && <StatusBadge tone={installationStatus[o.installation.status].tone} label={`Install: ${installationStatus[o.installation.status].label}`} />}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}

        {state && filtered.length > 0 && (
          <div data-print-hide className="flex flex-col items-center justify-between gap-3 border-t border-line px-4 py-3 text-sm sm:flex-row">
            <div className="flex items-center gap-2 text-copy">
              <label htmlFor="page-size">Rows per page</label>
              <select id="page-size" value={size} onChange={(e) => update({ size: e.target.value === "25" ? null : e.target.value })} className="h-9 rounded-md border border-line bg-panel px-2 text-sm text-ink">
                {[10, 25, 50, 100].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
            <p className="text-copy">
              {(current - 1) * size + 1}–{Math.min(current * size, filtered.length)} of {filtered.length}
            </p>
            <div className="flex items-center gap-1">
              <button type="button" disabled={current <= 1} onClick={() => update({ page: String(current - 1) })} aria-label="Previous page" className="grid h-9 w-9 place-items-center rounded-md ring-1 ring-line hover:ring-brand disabled:opacity-40">
                <ChevronLeft size={17} aria-hidden />
              </button>
              <span className="px-2 tabular-nums text-ink">
                Page {current} of {pages}
              </span>
              <button type="button" disabled={current >= pages} onClick={() => update({ page: String(current + 1) })} aria-label="Next page" className="grid h-9 w-9 place-items-center rounded-md ring-1 ring-line hover:ring-brand disabled:opacity-40">
                <ChevronRight size={17} aria-hidden />
              </button>
            </div>
          </div>
        )}
      </div>
    </AdminPage>
  );
}

export function Select({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-copy">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-lg border border-line bg-panel px-2.5 text-sm text-ink focus:border-brand focus:outline-none">
        {children}
      </select>
    </div>
  );
}

function DateInput({ id, label, value, onChange, min, max }: { id: string; label: string; value: string; onChange: (v: string) => void; min?: string; max?: string }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-copy">{label}</label>
      <input id={id} type="date" value={value} min={min} max={max} onChange={(e) => onChange(e.target.value)} className="h-10 w-full rounded-lg border border-line bg-panel px-2.5 text-sm text-ink focus:border-brand focus:outline-none" />
    </div>
  );
}

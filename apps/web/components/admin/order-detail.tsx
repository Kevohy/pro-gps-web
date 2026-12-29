"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, ArrowRight, Ban, CalendarDays, CheckCircle2, ChevronDown, CircleDollarSign, Loader2, Lock, Mail, MoreHorizontal, NotebookPen, PackageSearch, Printer, Send, Truck, UserCog, Wrench } from "lucide-react";
import { adminService, useAdmin } from "@/lib/admin/store";
import { actionLabels, deliveryMethod, deliveryStatus, installationStatus, orderStatus, paymentMethod, paymentStatus, roles, sensitive, slots } from "@/lib/orders/status";
import { addDays, fmtDate, fmtDateTime, fmtDay, fmtTime, ksh, nairobiDay } from "@/lib/orders/format";
import type { ActionPayload, ActivityEvent, AdminSnapshot, Booking, Order, OrderAction, SlotId } from "@/lib/orders/types";
import { AdminPage, card } from "@/components/admin/shell";
import { EmailHistory } from "@/components/admin/email-history";
import { Dialog, Empty, Skeleton, StatusBadge } from "@/components/orders/ui";

const workflow: (OrderAction | "print")[] = ["confirm", "process", "ready", "dispatch", "deliver", "schedule_installation", "assign_technician", "complete_installation", "complete"];

const ACTIVE_BOOKING = ["confirmed", "technician_assigned", "rescheduled", "in_progress"];
/** Display hint only: the database refuses a double booking even if this misses one. */
export function technicianBusy(state: AdminSnapshot, techId: string, at: { date: string; slot: SlotId }, exceptBooking?: string): Booking | undefined {
  return state.bookings.find((b) => b.id !== exceptBooking && b.technicianId === techId && ACTIVE_BOOKING.includes(b.status) && b.confirmed?.date === at.date && b.confirmed?.slot === at.slot);
}

export function OrderDetail({ id }: { id: string }) {
  const state = useAdmin();
  if (!state)
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  const order = state.orders.find((o) => o.id === id);
  if (!order)
    return (
      <AdminPage title="Order not found" crumbs={[{ name: "Orders", href: "/admin/orders" }, { name: "Not found" }]}>
        <div className={card}>
          <Empty icon={<PackageSearch size={22} aria-hidden />} title="This order doesn't exist" text="Check the link, or find the order from the orders list." action={<Link href="/admin/orders" className="text-sm font-semibold text-accent hover:underline">Back to orders</Link>} />
        </div>
      </AdminPage>
    );
  return <Detail state={state} order={order} />;
}

type DialogKind = OrderAction | null;

function Detail({ state, order: o }: { state: AdminSnapshot; order: Order }) {
  const me = state.me;
  const staffName = (id?: string) => state.staff.find((x) => x.id === id)?.name;
  // The server sends only the actions this person may take on this order right now.
  const allowed: (OrderAction | "print")[] = [...o.actions, "print"];
  const primary = allowed.filter((a) => workflow.includes(a));
  const more = allowed.filter((a) => !workflow.includes(a));
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const st = orderStatus[o.status];
  const pay = paymentStatus[o.payment.status];
  const customer = state.customers.find((c) => c.id === o.customerId);
  const previous = state.orders.filter((x) => x.customerId === o.customerId && x.id !== o.id);
  const lifetime = state.orders.filter((x) => x.customerId === o.customerId && x.status !== "cancelled").reduce((t, x) => t + x.total, 0);
  const booking = state.bookings.find((b) => b.id === o.installation.bookingId);

  const run = async (action: OrderAction, payload: ActionPayload = {}) => {
    const res = await adminService.orderAction(o.id, action, payload);
    if (!res.ok) return res.error;
    setDialog(null);
    setToast(`Saved: ${actionLabels[action]}`);
    setTimeout(() => setToast(null), 3500);
    return null;
  };

  const start = (a: OrderAction | "print") => {
    setMoreOpen(false);
    if (a === "print") return window.print();
    setDialog(a);
  };

  const icon: Partial<Record<OrderAction | "print", React.ReactNode>> = {
    confirm: <CheckCircle2 size={16} aria-hidden />,
    dispatch: <Truck size={16} aria-hidden />,
    deliver: <Truck size={16} aria-hidden />,
    schedule_installation: <CalendarDays size={16} aria-hidden />,
    assign_technician: <Wrench size={16} aria-hidden />,
    complete_installation: <Wrench size={16} aria-hidden />,
    complete: <CheckCircle2 size={16} aria-hidden />,
    cancel: <Ban size={16} aria-hidden />,
    refund: <CircleDollarSign size={16} aria-hidden />,
    record_payment: <CircleDollarSign size={16} aria-hidden />,
    assign_staff: <UserCog size={16} aria-hidden />,
    send_update: <Send size={16} aria-hidden />,
    add_note: <NotebookPen size={16} aria-hidden />,
    resend_confirmation: <Mail size={16} aria-hidden />,
    print: <Printer size={16} aria-hidden />,
  };

  return (
    <AdminPage
      title={o.number}
      crumbs={[{ name: "Orders", href: "/admin/orders" }, { name: o.number }]}
      description={
        <span className="flex flex-wrap items-center gap-2">
          <StatusBadge tone={st.tone} label={st.label} />
          <StatusBadge tone={pay.tone} label={pay.label} />
          {o.delivery.method !== "technician_visit" && <StatusBadge tone={deliveryStatus[o.delivery.status].tone} label={`Delivery: ${deliveryStatus[o.delivery.status].label}`} />}
          {o.installation.required && <StatusBadge tone={installationStatus[o.installation.status].tone} label={`Installation: ${installationStatus[o.installation.status].label}`} />}
        </span>
      }
      actions={
        <div className="flex flex-wrap items-center gap-2" data-print-hide>
          {primary.map((a, i) => (
            <button
              key={a}
              type="button"
              onClick={() => start(a)}
              className={`inline-flex h-10 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold ${i === 0 ? "bg-brand text-navy hover:bg-action-hover" : "border border-line bg-panel text-ink hover:border-brand"}`}
            >
              {icon[a]} {actionLabels[a as OrderAction]}
            </button>
          ))}
          <div className="relative">
            <button type="button" onClick={() => setMoreOpen(!moreOpen)} aria-expanded={moreOpen} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-sm font-semibold text-ink hover:border-brand">
              <MoreHorizontal size={17} aria-hidden /> More <ChevronDown size={14} aria-hidden />
            </button>
            {moreOpen && (
              <div className="absolute right-0 top-12 z-20 w-64 rounded-xl border border-line bg-panel p-1.5 shadow-xl" onMouseLeave={() => setMoreOpen(false)}>
                {more.map((a) => (
                  <button key={a} type="button" onClick={() => start(a)} className={`flex min-h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm hover:bg-surface ${["cancel", "refund", "payment_failed", "return"].includes(a) ? "text-danger" : "text-ink"}`}>
                    <span className="text-muted">{icon[a] ?? <ArrowRight size={16} aria-hidden />}</span>
                    {a === "print" ? "Print" : actionLabels[a]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      }
    >
      {me.role !== "super_admin" && (
        <p className="mb-4 rounded-xl bg-info-bg px-4 py-2.5 text-sm text-info" data-print-hide>
          Signed in as <strong>{roles[me.role]}</strong>: only actions this role may take are shown. The server checks every action again.
        </p>
      )}
      {primary.length === 0 && ["completed", "cancelled", "returned"].includes(o.status) && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-surface px-4 py-2.5 text-sm text-copy ring-1 ring-line">
          <Lock size={15} aria-hidden /> This order is {st.label.toLowerCase()}. Its history is kept in full below.
        </p>
      )}

      <div data-print-area className="grid gap-5 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-5">
          {/* Products */}
          <Section title="Products">
            <ul className="divide-y divide-line">
              {o.items.map((it) => (
                <li key={it.slug + (it.packageLabel ?? "")} className="flex items-center gap-4 py-3 first:pt-0">
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="font-semibold text-ink">{it.name}</p>
                    <p className="text-copy">
                      SKU {it.sku}
                      {it.packageLabel ? ` · ${it.packageLabel}` : ""}
                    </p>
                    <p className="text-copy">
                      {it.qty} × {ksh(it.unitPrice)}
                    </p>
                  </div>
                  <p className="font-semibold tabular-nums text-ink">{ksh(it.lineTotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
              <KV k="Subtotal" v={ksh(o.subtotal)} />
              <KV k="Installation" v={o.installationFee ? ksh(o.installationFee) : o.installation.required ? "Free" : "Not required"} />
              <KV k="Delivery" v={o.deliveryFee ? ksh(o.deliveryFee) : "No charge"} />
              {o.discount > 0 && <KV k="Discount" v={`− ${ksh(o.discount)}`} />}
              <div className="flex justify-between pt-1.5 text-base">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-bold tabular-nums text-ink">{ksh(o.total)}</dd>
              </div>
            </dl>
          </Section>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Payment */}
            <Section title="Payment" icon={<CircleDollarSign size={16} aria-hidden />}>
              <dl className="space-y-1.5 text-sm">
                <KV k="Method" v={paymentMethod[o.payment.method]} />
                <KV k="Status" v={<StatusBadge tone={pay.tone} label={pay.label} />} />
                <KV k="Amount paid" v={ksh(o.payment.amountPaid)} />
                {o.payment.amountRefunded > 0 && <KV k="Refunded" v={ksh(o.payment.amountRefunded)} />}
                <KV k="Outstanding" v={<span className={o.total - o.payment.amountPaid > 0 && o.status !== "cancelled" ? "font-semibold text-warn" : ""}>{ksh(Math.max(0, o.total - o.payment.amountPaid))}</span>} />
              </dl>
              {o.payment.records.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
                  {o.payment.records.map((r) => (
                    <li key={r.id} className="flex items-start justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block text-ink">{r.kind === "refund" ? "Refund" : "Payment"} <span className="font-mono">{r.reference}</span></span>
                        <span className="text-xs text-copy">{fmtDateTime(r.at)} · {r.by}</span>
                      </span>
                      <span className={`shrink-0 font-semibold tabular-nums ${r.kind === "refund" ? "text-danger" : "text-ink"}`}>{r.kind === "refund" ? "− " : ""}{ksh(r.amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-muted">A payment is marked received only when a staff member records the amount and the reference they checked (for example the M-PESA code). Each entry is permanent.</p>
            </Section>

            {/* Installation */}
            <Section title="Installation" icon={<Wrench size={16} aria-hidden />}>
              {o.installation.required ? (
                <dl className="space-y-1.5 text-sm">
                  <KV k="Status" v={<StatusBadge tone={installationStatus[o.installation.status].tone} label={installationStatus[o.installation.status].label} />} />
                  <KV k="Customer chose" v={o.installation.choice === "technician" ? "Technician visit" : o.installation.choice === "later" ? "Book later" : "No installation"} />
                  {booking && <KV k="Vehicle" v={`${booking.vehicle.type} · ${booking.vehicle.make} ${booking.vehicle.model}`} />}
                  {booking?.vehicle.reg && <KV k="Registration" v={booking.vehicle.reg} mono />}
                  <KV k="Location" v={o.installation.location} />
                  {booking && <KV k="Preferred" v={`${fmtDay(booking.preferred.date)}, ${slots[booking.preferred.slot].label}`} />}
                  <KV k="Confirmed" v={o.installation.confirmed ? `${fmtDay(o.installation.confirmed.date)}, ${slots[o.installation.confirmed.slot].time}` : "Not scheduled"} />
                  <KV k="Technician" v={staffName(o.installation.technicianId) || "Not assigned"} />
                  {booking && <KV k="Booking" v={<Link href={`/admin/bookings?open=${booking.id}`} className="font-mono font-semibold text-accent hover:underline">{booking.number}</Link>} />}
                </dl>
              ) : (
                <p className="text-sm text-copy">No installation needed for this order.</p>
              )}
            </Section>
          </div>

          <Timeline events={o.history} />
        </div>

        <div className="space-y-5">
          <Section title="Order information">
            <dl className="space-y-1.5 text-sm">
              <KV k="Reference" v={o.number} mono />
              <KV k="Created" v={fmtDateTime(o.createdAt)} />
              <KV k="Last update" v={fmtDateTime(o.updatedAt)} />
              <KV k="Status" v={<StatusBadge tone={st.tone} label={st.label} />} />
              <KV k="Source" v={o.source.replace("_", " ").replace(/^\w/, (c) => c.toUpperCase())} />
              <KV k="Assigned to" v={staffName(o.assignedTo) || "Unassigned"} />
              <KV k="Fulfilment" v={`${deliveryMethod[o.delivery.method]}${o.delivery.method !== "technician_visit" ? ` · ${deliveryStatus[o.delivery.status].label}` : ""}`} />
            </dl>
            {o.notes && <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-sm text-ink"><span className="font-semibold">Customer note:</span> {o.notes}</p>}
          </Section>

          <Section title="Customer">
            <p className="font-semibold text-ink">{o.customer.name}</p>
            <dl className="mt-2 space-y-1.5 text-sm">
              <KV k="Phone" v={<a href={`tel:${o.customer.phone}`} className="text-accent hover:underline">{o.customer.phone}</a>} />
              <KV k="Email" v={<a href={`mailto:${o.customer.email}`} className="break-all text-accent hover:underline">{o.customer.email}</a>} />
              <KV k="County" v={o.address.county} />
              <KV k="Town" v={o.address.town} />
              <KV k="Address" v={o.address.location} />
              <KV k="Lifetime value" v={ksh(lifetime)} />
            </dl>
            {customer && (
              <Link href={`/admin/customers/${customer.id}`} className="mt-3 inline-flex text-sm font-semibold text-accent hover:underline">
                Open customer profile
              </Link>
            )}
            <div className="mt-4 border-t border-line pt-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Previous orders ({previous.length})</p>
              <ul className="mt-2 space-y-1.5">
                {previous.slice(0, 5).map((p) => (
                  <li key={p.id}>
                    <Link href={`/admin/orders/${p.id}`} className="flex items-center justify-between gap-2 rounded-md px-1 py-1 text-sm hover:bg-surface">
                      <span className="font-mono text-ink">{p.number}</span>
                      <span className="text-xs text-copy">{fmtDate(p.createdAt)}</span>
                      <StatusBadge tone={orderStatus[p.status].tone} label={orderStatus[p.status].label} />
                    </Link>
                  </li>
                ))}
                {previous.length === 0 && <li className="text-sm text-copy">First order from this customer.</li>}
              </ul>
            </div>
          </Section>

          <EmailHistory emails={o.emails} canResend={me.permissions.capabilities.includes("resend_email")} />
        </div>
      </div>

      {dialog && <ActionDialog action={dialog} order={o} state={state} onClose={() => setDialog(null)} run={run} />}
      {toast && (
        <div role="status" className="toast-in fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-page shadow-xl">
          <CheckCircle2 size={16} className="mr-2 inline" aria-hidden />
          {toast}
        </div>
      )}
    </AdminPage>
  );
}

/* ---------------- dialogs ---------------- */

function ActionDialog({ action, order: o, state, onClose, run }: { action: OrderAction; order: Order; state: AdminSnapshot; onClose: () => void; run: (a: OrderAction, p?: ActionPayload) => Promise<string | null> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [date, setDate] = useState(o.installation.confirmed?.date ?? addDays(nairobiDay(new Date()), 1));
  const [slot, setSlot] = useState<SlotId>(o.installation.confirmed?.slot ?? "morning");
  const [vehicle, setVehicle] = useState({ type: "Car", make: "", model: "", reg: "" });
  const staffName = (id?: string) => state.staff.find((x) => x.id === id)?.name;
  const [tech, setTech] = useState(o.installation.technicianId ?? "");
  const [staffId, setStaffId] = useState(o.assignedTo ?? "");
  const [ref, setRef] = useState("");
  const outstanding = Math.max(0, o.total - o.payment.amountPaid);
  const refundable = o.payment.amountPaid - o.payment.amountRefunded;
  const [amount, setAmount] = useState(String(action === "refund" ? refundable : outstanding));
  const [msg, setMsg] = useState("");

  const ap = action === "assign_technician" ? o.installation.confirmed : { date, slot };
  const clash = tech && ap ? technicianBusy(state, tech, ap, o.installation.bookingId) : undefined;

  const submit = async () => {
    setBusy(true);
    setError(null);
    const payload: ActionPayload = { note: note || undefined };
    if (action === "schedule_installation") Object.assign(payload, { appointment: { date, slot }, technicianId: tech || undefined, vehicle: vehicle.make && vehicle.model ? { ...vehicle, reg: vehicle.reg || undefined } : undefined });
    if (action === "assign_technician") payload.technicianId = tech;
    if (action === "assign_staff") payload.staffId = staffId || null;
    if (action === "cancel" || action === "return" || action === "payment_failed") payload.reason = reason;
    if (action === "refund") Object.assign(payload, { amount: Number(amount), reason, reference: ref.trim() });
    if (action === "record_payment") Object.assign(payload, { amount: Number(amount), reference: ref.trim() });
    if (action === "send_update") payload.customerMessage = msg;
    const e = await run(action, payload);
    setBusy(false);
    if (e) setError(e);
  };

  const danger = ["cancel", "refund", "return", "payment_failed"].includes(action);
  const label = actionLabels[action];
  const field = "h-11 w-full rounded-lg border border-line bg-panel px-3 text-sm text-ink focus:border-brand focus:outline-none";
  const area = "min-h-24 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none";

  return (
    <Dialog
      title={label}
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary rounded-xl">Cancel</button>
          <button
            type="button"
            disabled={busy || !!clash}
            onClick={submit}
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-60 ${danger ? "bg-danger text-page" : "bg-brand text-navy hover:bg-action-hover"}`}
          >
            {busy && <Loader2 size={16} className="animate-spin" aria-hidden />}
            {sensitive.includes(action) ? `Yes, ${label.toLowerCase()}` : label}
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        {sensitive.includes(action) && (
          <p className="flex items-start gap-2 rounded-lg bg-warn-bg px-3 py-2.5 text-warn">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            {action === "cancel" && `Cancel order ${o.number}? Stock is released, any booking is cancelled and the customer is told.`}
            {action === "refund" && "Record a refund you have already made. This does not move money: it records the refund and emails the customer."}
            {action === "return" && "Mark this order as returned."}
            {action === "payment_failed" && "Mark the payment as failed. The customer is told no money was taken."}
            {action === "complete" && "Close this order as completed. Its history stays available."}
          </p>
        )}
        {(action === "confirm" || action === "process" || action === "ready" || action === "dispatch" || action === "deliver" || action === "complete_installation") && (
          <p className="text-copy">
            Status changes from <strong className="text-ink">{orderStatus[o.status].label}</strong> to the next step. The change is added to the permanent history{["confirm", "dispatch", "deliver", "complete_installation"].includes(action) ? " and the customer is emailed" : ""}.
          </p>
        )}

        {action === "schedule_installation" && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Labeled id="d-date" label="Date">
                <input id="d-date" type="date" min={nairobiDay(new Date())} value={date} onChange={(e) => setDate(e.target.value)} className={field} />
              </Labeled>
              <Labeled id="d-slot" label="Time">
                <select id="d-slot" value={slot} onChange={(e) => setSlot(e.target.value as SlotId)} className={field}>
                  {(Object.keys(slots) as SlotId[]).map((s) => (
                    <option key={s} value={s}>{slots[s].label} · {slots[s].time}</option>
                  ))}
                </select>
              </Labeled>
            </div>
            <TechPicker state={state} value={tech} onChange={setTech} at={{ date, slot }} exceptBooking={o.installation.bookingId} optional />
            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="mb-1.5 text-xs font-semibold text-copy">Vehicle (optional, can be added later)</legend>
              <input aria-label="Vehicle make" placeholder="Make, e.g. Toyota" value={vehicle.make} onChange={(e) => setVehicle({ ...vehicle, make: e.target.value })} className={field} />
              <input aria-label="Vehicle model" placeholder="Model, e.g. Probox" value={vehicle.model} onChange={(e) => setVehicle({ ...vehicle, model: e.target.value })} className={field} />
              <input aria-label="Registration" placeholder="Registration, e.g. KDA 123A" value={vehicle.reg} onChange={(e) => setVehicle({ ...vehicle, reg: e.target.value.toUpperCase() })} className={`${field} font-mono`} />
            </fieldset>
          </>
        )}
        {action === "assign_technician" && <TechPicker state={state} value={tech} onChange={setTech} at={o.installation.confirmed} exceptBooking={o.installation.bookingId} />}
        {clash && (
          <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2.5 text-danger">
            Double booking: {staffName(clash.technicianId)} already has {clash.number} at this time. Choose another technician or time.
          </p>
        )}

        {action === "assign_staff" && (
          <Labeled id="d-staff" label="Staff member">
            <select id="d-staff" value={staffId} onChange={(e) => setStaffId(e.target.value)} className={field}>
              <option value="">Nobody (unassign)</option>
              {state.staff.filter((s) => s.role !== "technician" && s.active).map((s) => (
                <option key={s.id} value={s.id}>{s.name} · {roles[s.role]}</option>
              ))}
            </select>
          </Labeled>
        )}
        {(action === "cancel" || action === "return" || action === "payment_failed") && (
          <Labeled id="d-reason" label={action === "cancel" ? "Reason (required)" : "Reason"}>
            <textarea id="d-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={area} />
          </Labeled>
        )}
        {action === "refund" && (
          <>
            <Labeled id="d-amt" label={`Amount (KSh, up to ${refundable.toLocaleString("en-KE")})`}>
              <input id="d-amt" type="number" min={1} max={refundable} value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
            </Labeled>
            <Labeled id="d-ref" label="Refund reference (required)">
              <input id="d-ref" value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} className={`${field} font-mono`} />
            </Labeled>
            <Labeled id="d-reason" label="Reason">
              <textarea id="d-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={area} />
            </Labeled>
          </>
        )}
        {action === "record_payment" && (
          <>
            <p className="rounded-lg bg-info-bg px-3 py-2.5 text-info">Only record a payment you have checked yourself, for example in the M-PESA statement. The customer is emailed that the payment was received.</p>
            <Labeled id="d-pamt" label={`Amount received (KSh, up to ${outstanding.toLocaleString("en-KE")})`}>
              <input id="d-pamt" type="number" min={1} max={outstanding} value={amount} onChange={(e) => setAmount(e.target.value)} className={field} />
            </Labeled>
            <Labeled id="d-ref" label="Payment reference you checked (required)">
              <input id="d-ref" value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="e.g. M-PESA code" className={`${field} font-mono`} />
            </Labeled>
          </>
        )}
        {action === "send_update" && (
          <>
            <Labeled id="d-msg" label="Message to the customer">
              <textarea id="d-msg" value={msg} maxLength={300} onChange={(e) => setMsg(e.target.value)} className={area} placeholder="e.g. Your tracker is ready. Our technician will call you tomorrow morning." />
            </Labeled>
            <p className="text-xs text-copy">Shown on the customer&apos;s tracking page and emailed to {o.customer.email}. {msg.length}/300</p>
          </>
        )}
        {action === "resend_confirmation" && <p className="text-copy">Send the order confirmation email to {o.customer.email} again. A new email record is created; the original stays in the history.</p>}
        {action === "add_note" && (
          <>
            <Labeled id="d-note" label="Internal note">
              <textarea id="d-note" value={note} onChange={(e) => setNote(e.target.value)} className={area} />
            </Labeled>
            <p className="flex items-center gap-1.5 text-xs text-copy">
              <Lock size={13} aria-hidden /> Staff only. Never shown to the customer.
            </p>
          </>
        )}
        {!["add_note", "send_update", "cancel", "return", "payment_failed", "refund"].includes(action) && (
          <Labeled id="d-note2" label="Note for the history (optional, staff only)">
            <textarea id="d-note2" value={note} onChange={(e) => setNote(e.target.value)} className={`${area} min-h-16`} />
          </Labeled>
        )}
        {error && (
          <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2.5 font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

export function TechPicker({ state, value, onChange, at, exceptBooking, optional }: { state: AdminSnapshot; value: string; onChange: (v: string) => void; at?: { date: string; slot: SlotId }; exceptBooking?: string; optional?: boolean }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-semibold text-copy">Technician{optional ? " (optional)" : ""}</legend>
      <div className="grid gap-2">
        {optional && (
          <label className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm ${value === "" ? "border-brand bg-brand-50" : "border-line"}`}>
            <input type="radio" name="tech" checked={value === ""} onChange={() => onChange("")} className="accent-[var(--color-brand)]" />
            Assign later
          </label>
        )}
        {state.staff.filter((t) => t.role === "technician" && t.active).map((t) => {
          const busy = at ? technicianBusy(state, t.id, at, exceptBooking) : undefined;
          return (
            <label key={t.id} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 text-sm ${value === t.id ? "border-brand bg-brand-50" : "border-line"}`}>
              <input type="radio" name="tech" checked={value === t.id} onChange={() => onChange(t.id)} className="accent-[var(--color-brand)]" />
              <span className="flex-1 text-ink">{t.name}</span>
              {busy ? <StatusBadge tone="danger" label={`Booked: ${busy.number}`} /> : at ? <StatusBadge tone="ok" label="Free" /> : null}
            </label>
          );
        })}
        {!state.staff.some((t) => t.role === "technician" && t.active) && <p className="text-sm text-copy">No active technicians. A super admin can add one with the create-admin command.</p>}
      </div>
    </fieldset>
  );
}

/* ---------------- timeline ---------------- */

const kinds = { all: "All", status: "Status", payment: "Payments", installation: "Installation", notification: "Customer updates", note: "Internal notes" } as const;

export function Timeline({ events, title = "Order history" }: { events: ActivityEvent[]; title?: string }) {
  const [filter, setFilter] = useState<keyof typeof kinds>("all");
  const list = events
    .filter((e) => filter === "all" || e.kind === filter || (filter === "installation" && e.kind === "assignment") || (filter === "note" && e.internal))
    .slice()
    .reverse();
  return (
    <section className={`${card} p-5`} aria-labelledby="hist-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="hist-title" className="font-semibold text-ink">{title}</h2>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter history">
          {(Object.keys(kinds) as (keyof typeof kinds)[]).map((k) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className="min-h-8 rounded-full px-2.5 text-xs font-semibold text-copy ring-1 ring-line hover:text-ink aria-pressed:bg-ink aria-pressed:text-page aria-pressed:ring-ink">
              {kinds[k]}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-1 text-xs text-muted">Append-only: entries are never edited or removed. Times in Nairobi (EAT).</p>
      <ol className="mt-5">
        {list.map((e, i) => (
          <li key={e.id} className="relative flex gap-4 pb-5 last:pb-0">
            {i < list.length - 1 && <span className="absolute left-[11px] top-7 h-[calc(100%-1.5rem)] w-px bg-line" aria-hidden />}
            <span className={`relative z-[1] mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ring-4 ring-panel ${e.internal ? "bg-warn-bg text-warn" : e.kind === "status" ? "bg-brand-50 text-accent" : e.kind === "payment" ? "bg-ok-bg text-ok" : "bg-surface text-muted ring-1"}`}>
              {e.internal ? <Lock size={12} aria-hidden /> : e.kind === "payment" ? <CircleDollarSign size={13} aria-hidden /> : e.kind === "notification" ? <Send size={12} aria-hidden /> : <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-sm font-semibold text-ink">
                  {e.action}
                  {e.internal && <span className="ml-2 rounded bg-warn-bg px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-warn">Internal</span>}
                </p>
                <p className="text-xs tabular-nums text-muted">
                  {fmtDate(e.at)} · {fmtTime(e.at)}
                </p>
              </div>
              <p className="text-xs text-copy">
                By {e.by}
                {e.from && e.to && e.kind === "status" && (
                  <>
                    {" · "}
                    {orderStatus[e.from as keyof typeof orderStatus]?.label ?? e.from} → {orderStatus[e.to as keyof typeof orderStatus]?.label ?? e.to}
                  </>
                )}
                {e.from && e.to && e.kind === "payment" && (
                  <>
                    {" · "}
                    {paymentStatus[e.from as keyof typeof paymentStatus]?.label ?? e.from} → {paymentStatus[e.to as keyof typeof paymentStatus]?.label ?? e.to}
                  </>
                )}
              </p>
              {e.note && <p className={`mt-1.5 rounded-lg px-3 py-2 text-sm ${e.internal ? "bg-warn-bg/60 text-ink" : "bg-surface text-ink"}`}>{e.note}</p>}
              {e.customerText && !e.internal && e.kind !== "status" && <p className="mt-1 text-xs text-copy">Customer sees: “{e.customerText}”</p>}
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="py-6 text-center text-sm text-copy">Nothing in this category yet.</li>}
      </ol>
    </section>
  );
}

/* ---------------- small parts ---------------- */

function Section({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={`${card} p-5`}>
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-ink">
        {icon && <span className="text-muted">{icon}</span>}
        {title}
      </h2>
      {children}
    </section>
  );
}

function KV({ k, v, mono }: { k: string; v: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="shrink-0 text-copy">{k}</dt>
      <dd className={`min-w-0 text-right text-ink ${mono ? "font-mono" : ""}`}>{v}</dd>
    </div>
  );
}

function Labeled({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-copy">{label}</label>
      {children}
    </div>
  );
}

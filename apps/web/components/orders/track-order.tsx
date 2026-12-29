"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, Car, Check, Clock, Headphones, KeyRound, Loader2, LogOut, MapPin, MessageCircle, Phone, ShieldCheck, Truck, Wrench, X } from "lucide-react";
import { api } from "@/lib/orders/service";
import { bookingNextStep, bookingStatus, bookingTimeline, customerTimeline, deliveryMethod, installationStatus, nextStep, orderStatus, paymentMethod, paymentStatus, slots, type TimelineStep } from "@/lib/orders/status";
import { fmtDateTime, fmtDay, ksh } from "@/lib/orders/format";
import type { CustomerBooking, CustomerOrder, TimelineEntry } from "@/lib/orders/types";
import { isEmail } from "@/lib/shop/kenya";
import { whatsapp } from "@/lib/personal";
import { contact } from "@/lib/site";
import { Field, TextArea, TextInput } from "@/components/shop/form-fields";
import { Dialog, Skeleton, StatusBadge } from "@/components/orders/ui";
import { Turnstile, turnstileSiteKey } from "@/components/turnstile";

/*
 * Order and booking tracking without an account.
 * The customer gives the reference and the email used, and we email a 6-digit
 * code. Only after the code is checked does the server set a short private
 * session (an HttpOnly cookie) that lets this browser see the record. A
 * reference on its own never shows anything. The browser stores nothing else.
 */

type Kind = "order" | "booking";
const words = {
  order: { noun: "order", Noun: "Order", ref: /^PT-ORD-\d{4}-\d{6}$/, example: "PT-ORD-2026-000001" },
  booking: { noun: "booking", Noun: "Booking", ref: /^PT-BKG-\d{4}-\d{6}$/, example: "PT-BKG-2026-000001" },
} as const;

export function TrackOrder() {
  return <Track kind="order" />;
}
export function TrackBooking() {
  return <Track kind="booking" />;
}

type Found = { kind: "order"; data: CustomerOrder } | { kind: "booking"; data: CustomerBooking };

/** What this browser may see: a verified tracking session, or the record it just placed (?ref=). */
async function findTracked(kind: Kind): Promise<Found | null> {
  const pick = (d: { order?: CustomerOrder; booking?: CustomerBooking }) => (kind === "order" ? d.order : d.booking);
  const r = await api<{ order?: CustomerOrder; booking?: CustomerBooking }>(`track/${kind}`);
  if (r.ok && pick(r.data)) return { kind, data: pick(r.data) } as Found;
  const ref = new URLSearchParams(location.search).get("ref")?.toUpperCase();
  if (ref && words[kind].ref.test(ref)) {
    const p = await api<{ order?: CustomerOrder; booking?: CustomerBooking }>(`${kind}s/${encodeURIComponent(ref)}`);
    if (p.ok && pick(p.data)) return { kind, data: pick(p.data) } as Found;
  }
  return null;
}

function Track({ kind }: { kind: Kind }) {
  const [rec, setRec] = useState<Found | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => setRec(await findTracked(kind)), [kind]);

  useEffect(() => {
    let live = true;
    void findTracked(kind).then((found) => {
      if (!live) return;
      setRec(found);
      setLoading(false);
    });
    return () => {
      live = false;
    };
  }, [kind]);

  // Keep the view current while the page is open.
  useEffect(() => {
    if (!rec) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => clearInterval(t);
  }, [rec, load]);

  const leave = async () => {
    await api(`track/${kind}/logout`, { body: {} });
    const url = new URL(location.href);
    url.searchParams.delete("ref");
    history.replaceState(null, "", url);
    setRec(null);
  };

  if (loading) return <Skeleton className="h-72 w-full rounded-2xl" />;
  if (rec?.kind === "order") return <TrackedOrder order={rec.data} onLeave={leave} onChange={load} />;
  if (rec?.kind === "booking") return <TrackedBooking booking={rec.data} onLeave={leave} />;
  return <Verify kind={kind} onVerified={load} />;
}

/* ---------------- verification ---------------- */

function Verify({ kind, onVerified }: { kind: Kind; onVerified: () => Promise<void> }) {
  const w = words[kind];
  const [ref, setRef] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ ref?: string; email?: string; code?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [tsToken, setTsToken] = useState("");
  const [tsReset, setTsReset] = useState(0);
  const [challenge, setChallenge] = useState<{ id: string; sentTo: string; minutes: number } | null>(null);
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);

  // Pre-fill the reference from a link.
  useEffect(() => {
    const r = new URLSearchParams(location.search).get("ref");
    if (r) queueMicrotask(() => setRef(r.toUpperCase()));
  }, []);
  useEffect(() => {
    if (!cooldown) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);
  useEffect(() => {
    if (challenge) document.getElementById("tcode")?.focus();
  }, [challenge]);

  const request = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const er: typeof errors = {};
    const r = ref.trim().toUpperCase();
    if (!w.ref.test(r)) er.ref = `Enter the reference from your confirmation, for example ${w.example}`;
    if (!isEmail(email)) er.email = `Enter the email address you used for this ${w.noun}`;
    setErrors(er);
    if (Object.keys(er).length) return;
    if (turnstileSiteKey && !tsToken) return setErrors({ form: "Please wait for the security check below to finish, then try again." });
    setBusy(true);
    const res = await api<{ challengeId: string; sentTo: string; expiresInMinutes: number }>(`track/${kind}/code`, { body: { reference: r, email: email.trim(), ...(tsToken ? { turnstileToken: tsToken } : {}) } });
    setBusy(false);
    if (turnstileSiteKey) setTsReset((n) => n + 1);
    if (!res.ok) return setErrors({ form: res.message });
    setChallenge({ id: res.data.challengeId, sentTo: res.data.sentTo, minutes: res.data.expiresInMinutes });
    setCode("");
    setCooldown(60);
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) return setErrors({ code: "Enter the 6-digit code from the email" });
    setBusy(true);
    const res = await api(`track/${kind}/verify`, { body: { challengeId: challenge!.id, code: code.trim() } });
    if (!res.ok) {
      setBusy(false);
      return setErrors({ code: res.message });
    }
    await onVerified();
    setBusy(false);
  };

  const steps = [`Your ${w.noun}`, "Verify", "Track"];
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px] lg:gap-10">
      <div className="min-w-0 space-y-4">
        <ol className="flex items-center gap-2 text-sm font-semibold" aria-label="Progress">
          {steps.map((s, i) => {
            const at = challenge ? 1 : 0;
            return (
              <li key={s} className="flex items-center gap-2">
                <span className={`grid h-7 w-7 place-items-center rounded-full text-xs ${i < at ? "bg-ink text-page" : i === at ? "bg-brand text-navy" : "bg-surface text-muted ring-1 ring-line"}`} aria-current={i === at ? "step" : undefined}>
                  {i < at ? <Check size={14} strokeWidth={3} aria-hidden /> : i + 1}
                </span>
                <span className={i === at ? "text-ink" : "text-muted"}>{s}</span>
                {i < 2 && <span className="h-px w-6 bg-line sm:w-10" aria-hidden />}
              </li>
            );
          })}
        </ol>

        {!challenge ? (
          <form onSubmit={request} noValidate className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-ink">Find your {w.noun}</h2>
            {errors.form && (
              <p role="alert" className="mt-3 rounded-xl bg-danger-bg px-4 py-3 text-sm font-medium text-danger">
                {errors.form}
              </p>
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Field id="tref" label={`${w.Noun} reference`} error={errors.ref} hint="On your confirmation page and email">
                <TextInput id="tref" value={ref} placeholder={w.example} autoCapitalize="characters" spellCheck={false} error={errors.ref} hint="On your confirmation page and email" onChange={(e) => setRef(e.target.value.toUpperCase())} className="font-mono tracking-wide" />
              </Field>
              <Field id="temail" label="Email address" error={errors.email} hint={`The email you used for this ${w.noun}`}>
                <TextInput id="temail" type="email" inputMode="email" autoComplete="email" placeholder="name@example.com" value={email} error={errors.email} hint={`The email you used for this ${w.noun}`} onChange={(e) => setEmail(e.target.value)} />
              </Field>
            </div>
            <Turnstile onToken={setTsToken} resetKey={tsReset} />
            <button type="submit" disabled={busy} className="btn btn-primary mt-5 w-full rounded-xl sm:w-auto disabled:opacity-80">
              {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <KeyRound size={18} aria-hidden />} Email me a code
            </button>
          </form>
        ) : (
          <form onSubmit={verify} noValidate className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
            <h2 className="text-lg font-semibold text-ink">Enter your code</h2>
            <p className="mt-1 text-sm text-copy">
              If the details match our records, we have emailed a 6-digit code to <strong className="text-ink">{challenge.sentTo}</strong>. It expires in {challenge.minutes} minutes. Check your spam folder if you don&apos;t see it.
            </p>
            <div className="mt-4 max-w-xs">
              <Field id="tcode" label="Verification code" error={errors.code}>
                <TextInput id="tcode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} error={errors.code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} className="text-center font-mono text-xl tracking-[0.4em]" />
              </Field>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="submit" disabled={busy} className="btn btn-primary rounded-xl disabled:opacity-80">
                {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <ShieldCheck size={18} aria-hidden />} Verify and track
              </button>
              <button type="button" disabled={cooldown > 0 || busy} onClick={() => request()} className="min-h-11 rounded-lg px-2 text-sm font-semibold text-accent hover:underline disabled:text-muted disabled:no-underline">
                {cooldown > 0 ? `Send a new code in ${cooldown}s` : "Send a new code"}
              </button>
              <button type="button" onClick={() => setChallenge(null)} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-copy hover:text-ink">
                <ArrowLeft size={16} aria-hidden /> Change details
              </button>
            </div>
          </form>
        )}
      </div>

      <aside className="space-y-3 rounded-2xl border border-line bg-surface p-5 text-sm text-copy lg:self-start">
        <p className="font-semibold text-ink">Why we ask for a code</p>
        <p>Your {w.noun} includes your name, phone number and address. The code we email you makes sure only you can see them.</p>
        <p className="border-t border-line pt-3">
          Can&apos;t find your reference? Call <a href={`tel:${contact.phoneHref}`} className="font-semibold text-accent">{contact.phone}</a> or{" "}
          <a href={whatsapp(`Hi Protrack GPS, I need help finding my ${w.noun}.`)} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent">
            message us on WhatsApp
          </a>
          .
        </p>
      </aside>
    </div>
  );
}

/* ---------------- shared pieces ---------------- */

function Header({ label, reference, created, badges, onLeave, leaveLabel }: { label: string; reference: string; created: string; badges: React.ReactNode; onLeave: () => void; leaveLabel: string }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
      <div>
        <p className="text-sm text-copy">{label}</p>
        <p className="font-mono text-2xl font-bold tracking-wide text-ink">{reference}</p>
        <p className="mt-1 text-sm text-copy">Placed {fmtDateTime(created)} (Nairobi time)</p>
        <div className="mt-3 flex flex-wrap gap-2">{badges}</div>
      </div>
      <button type="button" onClick={onLeave} className="inline-flex min-h-11 items-center gap-2 self-start rounded-xl border border-line px-4 text-sm font-semibold text-ink hover:border-brand sm:self-center">
        <LogOut size={16} aria-hidden /> {leaveLabel}
      </button>
    </div>
  );
}

function NextBox({ text, ended }: { text: string; ended: boolean }) {
  return (
    <div className={`flex items-start gap-3 rounded-2xl p-4 sm:p-5 ${ended ? "bg-danger-bg" : "bg-brand-50"}`} aria-live="polite">
      <Clock size={20} className={`mt-0.5 shrink-0 ${ended ? "text-danger" : "text-accent"}`} aria-hidden />
      <div>
        <p className={`text-sm font-semibold uppercase tracking-wide ${ended ? "text-danger" : "text-accent"}`}>What happens next</p>
        <p className="mt-0.5 text-[15px] text-ink">{text}</p>
      </div>
    </div>
  );
}

function Progress({ title, steps, ended, endedText, extra }: { title: string; steps: TimelineStep[]; ended: boolean; endedText?: string; extra?: (s: TimelineStep) => string }) {
  return (
    <section aria-labelledby="tl-title" className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
      <h2 id="tl-title" className="text-lg font-semibold text-ink">{title}</h2>
      {ended && endedText && <p className="mt-3 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger">{endedText}</p>}
      <ol className="mt-5">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          return (
            <li key={s.status} className="relative flex gap-4 pb-6 last:pb-0" aria-current={s.state === "current" ? "step" : undefined}>
              {!last && <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${s.state === "done" ? "bg-ok" : "bg-line"}`} aria-hidden />}
              <span className={`relative z-[1] grid h-8 w-8 shrink-0 place-items-center rounded-full ${s.state === "done" ? "bg-ok text-page" : s.state === "current" ? (ended ? "bg-danger text-page" : "bg-brand text-navy ring-4 ring-brand/25") : "bg-surface text-muted ring-1 ring-line"}`}>
                {s.state === "done" ? <Check size={16} strokeWidth={3} aria-hidden /> : s.state === "current" && ended ? <X size={16} strokeWidth={3} aria-hidden /> : <span className="text-xs font-bold">{i + 1}</span>}
              </span>
              <div className="min-w-0 pt-1">
                <p className={`font-semibold ${s.state === "upcoming" ? "text-muted" : "text-ink"}`}>
                  {s.label}
                  {s.state === "current" && !ended && <span className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-accent">Current</span>}
                </p>
                <p className="text-sm text-copy">
                  {s.at ? fmtDateTime(s.at) : s.state === "upcoming" ? "Not yet" : ""}
                  {extra?.(s) ?? ""}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Updates({ entries }: { entries: TimelineEntry[] }) {
  const list = entries.slice().reverse();
  return (
    <section aria-labelledby="upd-title" className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
      <h2 id="upd-title" className="text-lg font-semibold text-ink">Updates</h2>
      <ul className="mt-3 divide-y divide-line">
        {list.map((u, i) => (
          <li key={u.at + i} className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-baseline sm:gap-4">
            <span className="shrink-0 text-xs text-muted sm:w-44">{fmtDateTime(u.at)}</span>
            <span className="text-sm text-ink">
              <span className="font-semibold">{u.label}.</span> {u.message}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-muted">Times are in Nairobi time (EAT). This page refreshes every minute while open.</p>
    </section>
  );
}

function Help({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <Card title="Need help?" icon={<Headphones size={17} aria-hidden />}>
      <div className="flex flex-col gap-2">
        <a href={`tel:${contact.phoneHref}`} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-accent">
          <Phone size={15} aria-hidden /> {contact.phone}
        </a>
        <a href={whatsapp(text)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-accent">
          <MessageCircle size={15} aria-hidden /> WhatsApp us
        </a>
        {children}
      </div>
    </Card>
  );
}

function Card({ title, icon, children }: { title: string; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-4">
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
        {icon && <span className="text-accent">{icon}</span>}
        {title}
      </h3>
      {children}
    </section>
  );
}

/* ---------------- order view ---------------- */

function TrackedOrder({ order, onLeave, onChange }: { order: CustomerOrder; onLeave: () => void; onChange: () => Promise<void> }) {
  const steps = customerTimeline(order);
  const st = orderStatus[order.status];
  const pay = paymentStatus[order.payment.status];
  const [cancelOpen, setCancelOpen] = useState(false);
  const [requested, setRequested] = useState(false);
  const ended = order.status === "cancelled" || order.status === "returned";
  const install = order.installation;
  const endEntry = order.timeline.findLast((e) => e.status === order.status);

  return (
    <div className="space-y-6">
      <Header label="Order" reference={order.reference} created={order.createdAt} onLeave={onLeave} leaveLabel="Track another order" badges={<><StatusBadge tone={st.tone} label={st.label} /><StatusBadge tone={pay.tone} label={pay.label} /></>} />
      <NextBox text={nextStep(order)} ended={ended} />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Progress
          title="Order progress"
          steps={steps}
          ended={ended}
          endedText={endEntry?.message ?? st.customer}
          extra={(s) => (s.status === "installation_scheduled" && install.appointment ? ` · Appointment ${fmtDay(install.appointment.date)}, ${slots[install.appointment.slot].time}` : "")}
        />

        <div className="space-y-4">
          <Card title="Order summary">
            <ul className="space-y-3">
              {order.items.map((it) => (
                <li key={it.slug + (it.option ?? "")} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold text-ink">{it.name}</span>
                    <span className="text-copy">{it.option ? `${it.option} · ` : ""}Qty {it.qty}</span>
                  </span>
                  <span className="text-sm font-semibold text-ink">{ksh(it.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex justify-between border-t border-line pt-3 text-sm">
              <span className="font-semibold text-ink">Total</span>
              <span className="font-bold text-ink">{ksh(order.total)}</span>
            </p>
          </Card>
          <Card title="Payment" icon={<ShieldCheck size={17} aria-hidden />}>
            <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
              {paymentMethod[order.payment.method]} <StatusBadge tone={pay.tone} label={pay.label} />
            </p>
            {order.payment.amountPaid > 0 && <p className="mt-1 text-xs text-copy">Received {ksh(order.payment.amountPaid)} of {ksh(order.total)}</p>}
          </Card>
          <Card title={deliveryMethod[order.delivery.method]} icon={<Truck size={17} aria-hidden />}>
            <p className="flex items-start gap-1.5 text-sm text-ink">
              <MapPin size={15} className="mt-0.5 shrink-0 text-muted" aria-hidden />
              {order.delivery.method === "collection" ? "Collection: we will tell you where." : [order.address.location, order.address.town, order.address.county].filter(Boolean).join(", ")}
            </p>
          </Card>
          {install.required && (
            <Card title="Installation" icon={<Wrench size={17} aria-hidden />}>
              <p className="text-sm text-ink">{installationStatus[install.status].label}</p>
              {install.appointment && (
                <p className="mt-1 flex items-start gap-1.5 text-sm text-copy">
                  <CalendarDays size={15} className="mt-0.5 shrink-0" aria-hidden />
                  {fmtDay(install.appointment.date)}, {slots[install.appointment.slot].time}
                  {install.technician ? ` · Technician: ${install.technician}` : ""}
                </p>
              )}
              {install.bookingReference && <p className="mt-1 text-xs text-copy">Booking <span className="font-mono">{install.bookingReference}</span></p>}
            </Card>
          )}
          <Help text={`Hi Protrack GPS, I have a question about order ${order.reference}.`}>
            {order.canRequestCancel &&
              (requested ? (
                <p role="status" className="rounded-lg bg-warn-bg px-3 py-2 text-xs font-medium text-warn">Cancellation requested. Our team will contact you.</p>
              ) : (
                <button type="button" onClick={() => setCancelOpen(true)} className="mt-1 inline-flex min-h-10 items-center justify-center rounded-lg border border-line text-sm font-semibold text-danger hover:border-danger">
                  Request cancellation
                </button>
              ))}
          </Help>
        </div>
      </div>

      <Updates entries={order.timeline} />

      {cancelOpen && (
        <CancelDialog
          reference={order.reference}
          onClose={() => setCancelOpen(false)}
          onDone={() => {
            setRequested(true);
            setCancelOpen(false);
            void onChange();
          }}
        />
      )}
      <p className="text-center">
        <Link href="/shop" className="text-sm font-semibold text-accent hover:underline">Continue shopping</Link>
      </p>
    </div>
  );
}

function CancelDialog({ reference, onClose, onDone }: { reference: string; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    if (reason.trim().length < 3) return setError("Tell us why you want to cancel");
    setBusy(true);
    setError("");
    const r = await api("track/order/cancel-request", { body: { reason: reason.trim() } });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    onDone();
  };
  return (
    <Dialog
      title="Request cancellation"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary rounded-xl">Keep my order</button>
          <button type="button" disabled={busy} onClick={send} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-danger px-4 text-sm font-semibold text-page disabled:opacity-70">
            {busy && <Loader2 size={16} className="animate-spin" aria-hidden />} Send request
          </button>
        </>
      }
    >
      <p className="text-sm text-copy">
        We&apos;ll ask our team to cancel order <strong className="text-ink">{reference}</strong>. It is not cancelled until we confirm.
      </p>
      <div className="mt-4">
        <Field id="creason" label="Reason" error={error}>
          <TextArea id="creason" value={reason} maxLength={300} onChange={(e) => setReason(e.target.value)} placeholder="Tell us why, so we can help" />
        </Field>
      </div>
    </Dialog>
  );
}

/* ---------------- booking view ---------------- */

function TrackedBooking({ booking: b, onLeave }: { booking: CustomerBooking; onLeave: () => void }) {
  const st = bookingStatus[b.status];
  const ended = b.status === "cancelled" || b.status === "no_show";
  const ap = b.confirmed ?? b.preferred;
  const endEntry = b.timeline.findLast((e) => e.status === b.status);
  return (
    <div className="space-y-6">
      <Header label="Installation booking" reference={b.reference} created={b.createdAt} onLeave={onLeave} leaveLabel="Track another booking" badges={<StatusBadge tone={st.tone} label={st.label} />} />
      <NextBox text={bookingNextStep(b)} ended={ended} />
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Progress title="Booking progress" steps={bookingTimeline(b)} ended={ended} endedText={endEntry?.message ?? st.customer} />
        <div className="space-y-4">
          <Card title={b.confirmed ? "Confirmed appointment" : "Requested time (not yet confirmed)"} icon={<CalendarDays size={17} aria-hidden />}>
            <p className="text-sm font-semibold text-ink">{fmtDay(ap.date)}</p>
            <p className="text-sm text-copy">{slots[ap.slot].label} · {slots[ap.slot].time}</p>
            {b.technician && <p className="mt-1 text-sm text-copy">Technician: {b.technician}</p>}
          </Card>
          <Card title="Vehicle" icon={<Car size={17} aria-hidden />}>
            <p className="text-sm text-ink">{b.vehicle.type} · {b.vehicle.make} {b.vehicle.model}{b.vehicle.year ? ` (${b.vehicle.year})` : ""}</p>
            {b.vehicle.reg && <p className="font-mono text-sm text-copy">{b.vehicle.reg}</p>}
            <p className="mt-1 text-xs text-copy">{b.service}</p>
          </Card>
          <Card title="Location" icon={<MapPin size={17} aria-hidden />}>
            <p className="text-sm text-ink">{[b.address.location, b.address.town, b.address.county].filter(Boolean).join(", ")}</p>
          </Card>
          {b.orderReference && (
            <Card title="Linked order">
              <Link href={`/track-order?ref=${encodeURIComponent(b.orderReference)}`} className="font-mono text-sm font-semibold text-accent hover:underline">{b.orderReference}</Link>
            </Card>
          )}
          <Help text={`Hi Protrack GPS, I have a question about booking ${b.reference}.`} />
        </div>
      </div>
      <Updates entries={b.timeline} />
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarDays, CheckCircle2, Clock, Download, Headphones, Mail, MapPin, PackageSearch, ShieldCheck, ShoppingBag, Smartphone, Truck, Wrench, XCircle } from "lucide-react";
import { api } from "@/lib/orders/service";
import { deliveryMethod, nextStep, orderStatus, paymentMethod, paymentStatus } from "@/lib/orders/status";
import { fmtDateTime, ksh } from "@/lib/orders/format";
import type { CustomerOrder } from "@/lib/orders/types";
import { whatsapp } from "@/lib/personal";
import { contact } from "@/lib/site";
import { Skeleton, StatusBadge } from "@/components/orders/ui";

/**
 * Shown after the server has saved an order. The details load from the API,
 * which only shows them to the browser that placed the order (a private cookie)
 * or to someone who verified with the emailed code. A reference alone shows nothing.
 */
export function OrderConfirmation({ reference }: { reference: string }) {
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "hidden" | "error">("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    void api<{ order: CustomerOrder }>(`orders/${encodeURIComponent(reference)}`, { signal: ctrl.signal }).then((r) => {
      if (r.ok) {
        setOrder(r.data.order);
        setState("ok");
      } else if (r.error !== "aborted") {
        setState(r.status === 404 || r.status === 400 ? "hidden" : "error");
        setMessage(r.message);
      }
    });
    return () => ctrl.abort();
  }, [reference]);

  if (state === "loading")
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-10" aria-busy="true" aria-label="Loading your order">
        <Skeleton className="mx-auto h-20 w-20 rounded-full" />
        <Skeleton className="mx-auto h-8 w-72" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );

  if (state !== "ok" || !order)
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-surface text-muted ring-1 ring-line">
          <PackageSearch size={26} aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-bold text-ink">{state === "error" ? "We couldn't load this order" : "Verify to see this order"}</h1>
        <p className="mt-2 text-copy">
          {state === "error"
            ? message
            : "For your privacy, order details only show in the browser where the order was placed. Use Track My Order with your order reference and email address: we email you a code."}
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2.5 sm:flex-row">
          <Link href={`/track-order?ref=${encodeURIComponent(reference)}`} className="btn btn-primary rounded-xl">Track my order</Link>
          <Link href="/shop" className="btn btn-secondary rounded-xl">Continue shopping</Link>
        </div>
      </div>
    );

  return <Confirmed order={order} />;
}

function PaymentPanel({ order }: { order: CustomerOrder }) {
  const s = order.payment.status;
  const box = "flex items-start gap-3 rounded-2xl border p-4 sm:p-5";
  if (s === "paid")
    return (
      <div className={`${box} border-ok/30 bg-ok-bg`}>
        <CheckCircle2 size={22} className="mt-0.5 shrink-0 text-ok" aria-hidden />
        <div>
          <p className="font-semibold text-ok">Payment received</p>
          <p className="mt-0.5 text-sm text-ink">We have received {ksh(order.payment.amountPaid)}. Thank you.</p>
        </div>
      </div>
    );
  if (s === "partially_paid")
    return (
      <div className={`${box} border-info/30 bg-info-bg`}>
        <Clock size={22} className="mt-0.5 shrink-0 text-info" aria-hidden />
        <div>
          <p className="font-semibold text-info">Part payment received</p>
          <p className="mt-0.5 text-sm text-ink">We have received {ksh(order.payment.amountPaid)} of {ksh(order.total)}. Our team will contact you about the balance.</p>
        </div>
      </div>
    );
  if (s === "failed")
    return (
      <div className={`${box} border-danger/30 bg-danger-bg`} role="alert">
        <XCircle size={22} className="mt-0.5 shrink-0 text-danger" aria-hidden />
        <div>
          <p className="font-semibold text-danger">Payment did not go through</p>
          <p className="mt-0.5 text-sm text-ink">
            Your order is saved, but no money was taken. Our team will contact you to complete payment, or you can{" "}
            <a href={whatsapp(`Hi Protrack GPS, my payment for order ${order.reference} did not go through.`)} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
              message us on WhatsApp
            </a>
            .
          </p>
        </div>
      </div>
    );
  return (
    <div className={`${box} border-warn/30 bg-warn-bg`}>
      <Clock size={22} className="mt-0.5 shrink-0 text-warn" aria-hidden />
      <div>
        <p className="font-semibold text-warn">Payment pending</p>
        <p className="mt-0.5 text-sm text-ink">
          Nothing has been charged. Our team will confirm the total with you and explain how to pay. Online M-PESA payment is coming soon.
        </p>
      </div>
    </div>
  );
}

function Confirmed({ order }: { order: CustomerOrder }) {
  const st = orderStatus[order.status];
  const pay = paymentStatus[order.payment.status];
  const help = whatsapp(`Hi Protrack GPS, I have a question about my order ${order.reference}.`);
  const steps = [
    { icon: <Headphones size={18} aria-hidden />, title: "We call to confirm", text: "Our team checks your order and calls you, usually within one working day." },
    order.installation.required
      ? { icon: <CalendarDays size={18} aria-hidden />, title: "We book your installation", text: "Choose a time that suits you. Installation is free and takes about 30 to 45 minutes." }
      : { icon: <Truck size={18} aria-hidden />, title: order.delivery.method === "collection" ? "Collect your order" : "We deliver your order", text: "We tell you when it's ready." },
    { icon: <Smartphone size={18} aria-hidden />, title: "Start tracking", text: "Download the free Protrack app and track your vehicle from anywhere." },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 min-[400px]:px-5 sm:px-8 sm:pt-10">
      <div data-print-area className="mt-2">
        {/* Success header */}
        <div className="text-center">
          <svg viewBox="0 0 64 64" className="tick-ring mx-auto h-20 w-20" aria-hidden>
            <circle cx="32" cy="32" r="30" className="fill-ok-bg stroke-ok" strokeWidth="2.5" />
            <path d="M20 33.5l8 8 16-17" className="tick-path stroke-ok" fill="none" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1 className="mt-4 text-[clamp(1.7rem,5.5vw,2.4rem)] font-bold tracking-tight text-ink">Thank you, {order.customer.name.split(" ")[0]}!</h1>
          <p className="mt-1 text-copy">Your order has been received and saved.</p>
          <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-copy"><Mail size={15} aria-hidden /> We are emailing a confirmation to {order.customer.email}.</p>
          <div className="mx-auto mt-5 inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-surface px-5 py-3">
            <span className="text-sm text-copy">
              Order reference <strong className="ml-1 font-mono text-base tracking-wide text-ink">{order.reference}</strong>
            </span>
            <span className="hidden h-4 w-px bg-line sm:block" aria-hidden />
            <span className="text-sm text-copy">{fmtDateTime(order.createdAt)} (Nairobi time)</span>
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <StatusBadge tone={st.tone} label={st.label} />
            <StatusBadge tone={pay.tone} label={pay.label} />
          </div>
        </div>

        <div className="mt-8" aria-live="polite">
          <PaymentPanel order={order} />
        </div>

        {/* Actions */}
        <div data-print-hide className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <Link href={`/track-order?ref=${encodeURIComponent(order.reference)}`} className="col-span-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-[15px] font-semibold text-navy hover:bg-action-hover sm:col-span-1">
            <PackageSearch size={18} aria-hidden /> Track my order
          </Link>
          <a href="#order-details" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm font-semibold text-ink hover:border-brand">
            View order details
          </a>
          <button type="button" onClick={() => window.print()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm font-semibold text-ink hover:border-brand">
            <Download size={17} aria-hidden /> Download summary
          </button>
          <Link href="/shop" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm font-semibold text-ink hover:border-brand">
            <ShoppingBag size={17} aria-hidden /> Continue shopping
          </Link>
          <a href={help} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm font-semibold text-ink hover:border-brand">
            <Headphones size={17} aria-hidden /> Contact support
          </a>
        </div>

        {/* Next steps */}
        <section aria-labelledby="next-title" className="mt-10">
          <h2 id="next-title" className="text-lg font-semibold text-ink">What happens next</h2>
          <p className="mt-1 text-sm text-copy">{nextStep(order)}</p>
          <ol className="mt-4 grid gap-3 sm:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-line bg-panel p-4">
                <span className="flex items-center gap-2 text-accent">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-50">{s.icon}</span>
                  <span className="text-xs font-bold uppercase tracking-wide">Step {i + 1}</span>
                </span>
                <p className="mt-2 font-semibold text-ink">{s.title}</p>
                <p className="mt-0.5 text-sm text-copy">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Details */}
        <section id="order-details" aria-labelledby="details-title" className="mt-10 scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-panel">
          <h2 id="details-title" className="border-b border-line px-5 py-4 text-lg font-semibold text-ink">Order details</h2>
          <ul className="divide-y divide-line">
            {order.items.map((it) => (
              <li key={it.slug + (it.option ?? "")} className="flex items-center gap-4 px-5 py-4">
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{it.name}</span>
                  <span className="block text-sm text-copy">
                    {it.option ? `${it.option} · ` : ""}Qty {it.qty} × {ksh(it.unitPrice)}
                  </span>
                </span>
                <span className="font-semibold text-ink">{ksh(it.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="space-y-2 border-t border-line bg-surface px-5 py-4 text-sm">
            <Row k="Subtotal" v={ksh(order.subtotal)} />
            <Row k="Installation" v={order.installationFee ? ksh(order.installationFee) : order.installation.required ? "Free" : "Not needed"} />
            <Row k="Delivery" v={order.deliveryFee ? ksh(order.deliveryFee) : order.delivery.method === "delivery" ? "Confirmed before payment" : "No charge"} />
            {order.discount > 0 && <Row k="Discount" v={`− ${ksh(order.discount)}`} />}
            <div className="flex items-center justify-between border-t border-line pt-3 text-base">
              <dt className="font-semibold text-ink">Total</dt>
              <dd className="text-xl font-bold text-ink">{ksh(order.total)}</dd>
            </div>
          </dl>

          <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
            <Info icon={<ShieldCheck size={18} aria-hidden />} title="Customer">
              {order.customer.name}
              <br />
              {order.customer.phone}
              <br />
              {order.customer.email}
            </Info>
            <Info icon={<MapPin size={18} aria-hidden />} title={deliveryMethod[order.delivery.method]}>
              {order.delivery.method === "collection" ? "We will tell you where and when to collect." : [order.address.location, order.address.town, order.address.county].filter(Boolean).join(", ")}
            </Info>
            <Info icon={<Wrench size={18} aria-hidden />} title="Installation">
              {order.installation.required
                ? order.delivery.method === "technician_visit"
                  ? "A technician will deliver and install at your location. Free."
                  : "Free installation, to be booked with our team."
                : "No installation needed."}
            </Info>
            <Info icon={<Smartphone size={18} aria-hidden />} title="Payment">
              {paymentMethod[order.payment.method]} · {pay.label}
            </Info>
          </div>
        </section>

        <p className="mt-6 text-center text-sm text-copy">
          Questions? Call <a href={`tel:${contact.phoneHref}`} className="font-semibold text-accent">{contact.phone}</a> and quote {order.reference}.
        </p>
      </div>

    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <dt className="text-copy">{k}</dt>
      <dd className="text-right font-medium text-ink">{v}</dd>
    </div>
  );
}

function Info({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-panel px-5 py-4">
      <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-muted">
        <span className="text-accent">{icon}</span>
        {title}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-ink">{children}</p>
    </div>
  );
}

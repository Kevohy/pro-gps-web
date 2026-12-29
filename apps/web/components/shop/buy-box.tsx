"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CalendarDays, Check, MessageCircle, ShoppingCart, Truck, Wrench, ShieldCheck, RefreshCw } from "lucide-react";
import { canBuy, formatKsh } from "@/lib/shop/catalog";
import { whatsapp } from "@/lib/personal";
import { shop } from "@/lib/shop/store";
import type { Product } from "@/lib/shop/types";
import { QtyStepper } from "@/components/shop/cart-items";
import { AvailabilityTag, BadgeTag, DemoTag, Price, categoryLabel, productTitle } from "@/components/shop/shop-ui";

export function BuyBox({ product: p }: { product: Product }) {
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [optionId, setOptionId] = useState(p.options?.[0]?.id);
  const option = p.options?.find((o) => o.id === optionId);
  const extra = option?.delta ?? 0;
  const buyable = canBuy(p);
  const title = productTitle(p);
  const enquire = whatsapp(
    p.price === undefined ? `Hi Protrack GPS, I'd like a quote for the ${title}.` : `Hi Protrack GPS, I'm interested in the ${title}${option ? ` (${option.label})` : ""}.`,
  );

  const buyNow = () => {
    shop.add(p.slug, qty, optionId, false);
    router.push("/checkout");
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[13px] font-medium text-muted">{categoryLabel(p)}</span>
        {p.badge && <BadgeTag badge={p.badge} />}
        {p.demo && <DemoTag />}
      </div>
      <h1 className="mt-2 text-[clamp(1.6rem,5.5vw,2.4rem)] font-bold leading-[1.15] tracking-tight text-ink">{p.name}</h1>
      {p.model && (
        <p className="mt-1 text-sm text-copy">
          Model <span className="font-semibold text-ink">{p.model}</span>
        </p>
      )}

      <div className="mt-4">
        <Price product={p} extra={extra} size="lg" />
        {p.price !== undefined && qty > 1 && (
          <p className="mt-1 text-sm text-copy">
            {qty} × {formatKsh(p.price + extra)} = <span className="font-semibold text-ink">{formatKsh((p.price + extra) * qty)}</span>
          </p>
        )}
        <AvailabilityTag value={p.availability} className="mt-2" />
      </div>

      <p className="mt-4 text-[15px] leading-relaxed text-copy">{p.summary}</p>

      <ul className="mt-4 space-y-2">
        {p.highlights.slice(0, 5).map((h) => (
          <li key={h} className="flex items-start gap-2.5 text-[15px] text-ink">
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand-50 text-accent">
              <Check size={13} strokeWidth={3} aria-hidden />
            </span>
            {h}
          </li>
        ))}
      </ul>

      {p.options && p.options.length > 1 && (
        <fieldset className="mt-6">
          <legend className="mb-2 text-sm font-semibold text-ink">Choose an option</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {p.options.map((o) => (
              <label
                key={o.id}
                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                  o.id === optionId ? "border-brand bg-brand-50" : "border-line bg-panel hover:border-brand/60"
                }`}
              >
                <input type="radio" name="option" value={o.id} checked={o.id === optionId} onChange={() => setOptionId(o.id)} className="sr-only" />
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${o.id === optionId ? "border-brand" : "border-line"}`}>
                  {o.id === optionId && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{o.label}</span>
                  <span className="block text-xs text-muted">
                    {o.delta ? `+ ${formatKsh(o.delta)}` : "Included"}
                    {o.note ? ` · ${o.note}` : ""}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-6 space-y-2.5">
        {buyable ? (
          <>
            <div className="flex gap-2.5">
              <QtyStepper value={qty} onChange={(n) => setQty(Math.max(1, n))} label={p.name} size="md" />
              <button type="button" onClick={buyNow} className="btn btn-primary min-h-12 flex-1 rounded-xl px-4">
                Buy now
              </button>
            </div>
            <button
              type="button"
              onClick={() => shop.add(p.slug, qty, optionId)}
              className="btn btn-secondary min-h-12 w-full rounded-xl"
            >
              <ShoppingCart size={18} aria-hidden /> Add to cart
            </button>
          </>
        ) : (
          <div className="rounded-xl border border-line bg-surface p-4 text-sm text-copy">
            {p.availability === "out"
              ? "This item is out of stock. Message us on WhatsApp and we'll tell you when it's back."
              : "This item is priced on request. Message us on WhatsApp for a quote."}
          </div>
        )}
        <div className="grid grid-cols-2 gap-2.5">
          <Link href={`/booking?product=${p.slug}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm font-semibold text-ink transition-colors hover:border-brand">
            <CalendarDays size={17} className="text-accent" aria-hidden /> Book installation
          </Link>
          <a
            href={enquire}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-line bg-panel px-3 text-sm font-semibold text-ink transition-colors hover:border-[#25d366]"
          >
            <MessageCircle size={17} className="text-[#1aa953]" aria-hidden /> {buyable ? "Ask on WhatsApp" : "Get a quote"}
          </a>
        </div>
      </div>

      <dl className="mt-6 divide-y divide-line rounded-2xl border border-line bg-panel">
        <InfoRow icon={<Wrench size={18} aria-hidden />} title="Installation" text={p.installation} />
        <InfoRow icon={<Truck size={18} aria-hidden />} title="Delivery" text={p.delivery} />
        <InfoRow icon={<ShieldCheck size={18} aria-hidden />} title="Warranty" text={p.warranty} />
        {p.renewal && <InfoRow icon={<RefreshCw size={18} aria-hidden />} title="Subscription and renewal" text={p.renewal} />}
      </dl>

      {/* Phone action bar */}
      <div
        data-sticky-buy
        className="fixed inset-x-0 bottom-0 z-40 h-[76px] border-t border-line bg-page/95 px-4 py-3 shadow-[0_-8px_30px_-12px_rgba(16,24,40,0.3)] backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] text-copy">{p.name}</p>
            <p className="font-bold text-ink">{p.price !== undefined ? formatKsh((p.price + extra) * qty) : "Price on request"}</p>
          </div>
          {buyable ? (
            <>
              <button type="button" onClick={() => shop.add(p.slug, qty, optionId)} aria-label="Add to cart" className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line bg-panel text-ink">
                <ShoppingCart size={20} aria-hidden />
              </button>
              <button type="button" onClick={buyNow} className="btn btn-primary min-h-12 rounded-xl px-5">
                Buy now
              </button>
            </>
          ) : (
            <a href={enquire} target="_blank" rel="noopener noreferrer" className="btn btn-primary min-h-12 rounded-xl px-5">
              Get a quote
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoRow({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <div className="flex gap-3 px-4 py-3.5">
      <span className="mt-0.5 shrink-0 text-accent">{icon}</span>
      <div>
        <dt className="text-sm font-semibold text-ink">{title}</dt>
        <dd className="mt-0.5 text-sm leading-relaxed text-copy">{text}</dd>
      </div>
    </div>
  );
}

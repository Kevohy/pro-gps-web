"use client";

import Link from "next/link";
import { Minus, Plus, Trash2 } from "lucide-react";
import { formatKsh, getProduct, linePrice } from "@/lib/shop/catalog";
import { MAX_QTY, shop } from "@/lib/shop/store";
import type { CartLine } from "@/lib/shop/types";
import { DemoTag, ProductMedia } from "@/components/shop/shop-ui";

export function QtyStepper({
  value,
  onChange,
  label,
  size = "sm",
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  size?: "sm" | "md";
}) {
  const h = size === "md" ? "h-12" : "h-10";
  return (
    <div className={`inline-flex items-center rounded-xl border border-line bg-panel ${h}`} role="group" aria-label={`Quantity for ${label}`}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1 && size === "md"}
        aria-label="Decrease quantity"
        className={`grid ${h} w-10 place-items-center rounded-l-xl text-ink hover:bg-surface disabled:text-muted/50 disabled:hover:bg-transparent`}
      >
        <Minus size={16} aria-hidden />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_QTY}
        value={value}
        aria-label="Quantity"
        onChange={(e) => {
          const n = Math.floor(Number(e.target.value));
          if (n >= 1) onChange(Math.min(MAX_QTY, n));
        }}
        className="w-10 bg-transparent text-center text-base font-semibold text-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= MAX_QTY}
        aria-label="Increase quantity"
        className={`grid ${h} w-10 place-items-center rounded-r-xl text-ink hover:bg-surface disabled:text-muted/50`}
      >
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}

export function CartItem({ line, onNavigate, large }: { line: CartLine; onNavigate?: () => void; large?: boolean }) {
  const p = getProduct(line.slug);
  if (!p) return null;
  const option = p.options?.find((o) => o.id === line.optionId);
  const unit = linePrice(line);
  return (
    <div className="flex gap-3 sm:gap-4">
      <Link href={`/shop/${p.slug}`} onClick={onNavigate} className="shrink-0" tabIndex={-1} aria-hidden>
        <ProductMedia product={p} sizes="96px" compact className={`rounded-xl ${large ? "h-16 w-16 min-[400px]:h-24 min-[400px]:w-24" : "h-16 w-16 min-[400px]:h-20 min-[400px]:w-20"}`} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-1">
          <div className="min-w-0 flex-1">
            <Link href={`/shop/${p.slug}`} onClick={onNavigate} className="font-semibold leading-snug text-ink hover:text-accent">
              {p.model && <span className="text-accent">{p.model} </span>}
              {p.name}
            </Link>
            {option && <p className="mt-0.5 text-[13px] text-copy">{option.label}</p>}
            <p className="mt-0.5 text-[13px] text-muted">{formatKsh(unit)} each</p>
            {p.demo && <DemoTag className="mt-1 inline-block" />}
          </div>
          <button
            type="button"
            onClick={() => shop.remove(line.slug, line.optionId)}
            aria-label={`Remove ${p.name}`}
            title="Remove"
            className="-mr-2 -mt-2 grid h-10 w-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface hover:text-danger"
          >
            <Trash2 size={17} aria-hidden />
          </button>
        </div>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2">
          <QtyStepper value={line.qty} label={p.name} onChange={(n) => shop.setQty(line.slug, line.optionId, n)} />
          <p className="font-semibold text-ink">{formatKsh(unit * line.qty)}</p>
        </div>
      </div>
    </div>
  );
}

/** Subtotal, installation and delivery lines. Delivery has no published rate yet, so it is shown as to be confirmed. */
export function CartSummaryLines({ subtotal, freeInstall, discount = 0, coupon }: { subtotal: number; freeInstall: boolean; discount?: number; coupon?: string }) {
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between gap-4">
        <dt className="text-copy">Subtotal</dt>
        <dd className="font-semibold text-ink">{formatKsh(subtotal)}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-copy">Installation</dt>
        <dd className={freeInstall ? "font-semibold text-ok" : "text-ink"}>{freeInstall ? "Free" : "Quoted if needed"}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-copy">Delivery</dt>
        <dd className="text-right text-ink">Confirmed before payment</dd>
      </div>
      {discount > 0 && (
        <div className="flex justify-between gap-4">
          <dt className="text-copy">Promo{coupon ? ` (${coupon})` : ""}</dt>
          <dd className="font-semibold text-ok">−{formatKsh(discount)}</dd>
        </div>
      )}
      <div className="flex justify-between gap-4 border-t border-line pt-3 text-base">
        <dt className="font-semibold text-ink">Total before delivery</dt>
        <dd className="font-bold text-ink">{formatKsh(Math.max(subtotal - discount, 0))}</dd>
      </div>
    </dl>
  );
}

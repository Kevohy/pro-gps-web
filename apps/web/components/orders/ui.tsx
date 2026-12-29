"use client";

import { useEffect, useRef } from "react";
import { FlaskConical, X } from "lucide-react";
import type { Tone } from "@/lib/orders/status";
import { trapTab } from "@/lib/shop/focus-trap";

/** Shared pieces for the order, tracking and admin screens. */

const toneCls: Record<Tone, string> = {
  neutral: "bg-surface text-copy ring-line",
  info: "bg-info-bg text-info ring-info/25",
  brand: "bg-brand-50 text-accent ring-brand/30",
  progress: "bg-progress-bg text-progress ring-progress/25",
  ok: "bg-ok-bg text-ok ring-ok/25",
  warn: "bg-warn-bg text-warn ring-warn/25",
  danger: "bg-danger-bg text-danger ring-danger/25",
};

const dotCls: Record<Tone, string> = {
  neutral: "bg-muted",
  info: "bg-info",
  brand: "bg-brand",
  progress: "bg-progress",
  ok: "bg-ok",
  warn: "bg-warn",
  danger: "bg-danger",
};

export function StatusBadge({ tone, label, className = "" }: { tone: Tone; label: string; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${toneCls[tone]} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dotCls[tone]}`} aria-hidden />
      {label}
    </span>
  );
}

export const toneDot = (t: Tone) => dotCls[t];

/** Banner on every screen that runs on demonstration data. */
export function DemoBanner({ children, compact }: { children?: React.ReactNode; compact?: boolean }) {
  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 rounded-xl border border-dashed border-warn/50 bg-warn-bg text-warn ${compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-[13px]"}`}
    >
      <FlaskConical size={compact ? 14 : 16} className="mt-0.5 shrink-0" aria-hidden />
      <p className="leading-relaxed">
        <strong className="font-bold uppercase tracking-wide">Demo mode</strong>{" "}
        {children ?? "Sample data on this computer only. No real orders, payments, SMS or emails."}
      </p>
    </div>
  );
}

/** Accessible modal dialog with focus trap, Escape and focus return. */
export function Dialog({
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("input, select, textarea, button:not([data-close])");
    (first ?? ref.current)?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
      if (e.key === "Tab" && ref.current) trapTab(e, ref.current);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      opener?.focus?.();
    };
  }, []);
  return (
    <div data-dialog-open className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-navy/55 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        tabIndex={-1}
        className={`relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-panel shadow-2xl ring-1 ring-line sm:rounded-2xl ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="dlg-title" className="text-lg font-semibold text-ink">{title}</h2>
          <button type="button" data-close onClick={onClose} aria-label="Close" className="grid h-10 w-10 place-items-center rounded-lg text-muted hover:bg-surface hover:text-ink">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-line bg-surface px-5 py-3 sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-surface ${className}`} aria-hidden />;
}

export function Empty({ icon, title, text, action }: { icon: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-surface text-muted ring-1 ring-line">{icon}</span>
      <p className="mt-3 font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-copy">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { NavItem } from "@/lib/business";

/** Item row shared by the desktop dropdowns and the mobile menu. */
export function NavItemRow({
  item,
  onPick,
  compact = false,
}: {
  item: NavItem;
  onPick?: () => void;
  compact?: boolean;
}) {
  const box = compact ? "h-12 w-12 rounded-xl" : "h-14 w-14 rounded-2xl";
  const img = compact ? "h-10 w-10" : "h-11 w-11";
  const inner = (
    <>
      <span
        className={`flex shrink-0 items-center justify-center bg-surface ring-1 ring-line ${box}`}
      >
        <Image src={item.icon} alt="" width={44} height={44} className={`menu-art ${img}`} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span
            className={`text-base font-semibold ${item.href ? "text-ink group-hover/item:text-accent" : "text-muted"} transition-colors`}
          >
            {item.title}
          </span>
          {!item.href && (
            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-accent">
              Coming soon
            </span>
          )}
        </span>
        <span className="block text-sm text-copy">{item.sub}</span>
      </span>
    </>
  );
  const cls = `group/item flex items-center gap-4 ${compact ? "px-4 py-3" : "rounded-2xl px-3 py-3.5"}`;
  if (!item.href)
    return (
      <div aria-disabled="true" className={cls}>
        {inner}
      </div>
    );
  return (
    <a
      href={item.href}
      onClick={onPick}
      {...(item.external
        ? { target: "_blank", rel: "noopener noreferrer" }
        : {})}
      className={`${cls} transition-colors ${compact ? "active:bg-surface" : "hover:bg-surface"}`}
    >
      {inner}
    </a>
  );
}

/** Desktop dropdown. Opens on hover or click, closes on outside click or Esc. */
export function NavDropdown({
  label,
  items,
}: {
  label: string;
  items: NavItem[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = `menu-${label.toLowerCase()}`;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const show = () => {
    if (timer.current) clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    timer.current = setTimeout(() => setOpen(false), 150);
  };

  return (
    <div ref={ref} className="relative" onMouseEnter={show} onMouseLeave={hide}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={id}
        className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-[15px] font-semibold xl:px-4 transition-colors ${
          open
            ? "text-accent"
            : "text-ink hover:text-accent"
        }`}
      >
        {label}
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <div
        id={id}
        className={`absolute top-full left-1/2 w-[380px] -translate-x-1/2 pt-3 transition-all duration-200 ${
          open ? "visible opacity-100" : "invisible -translate-y-1 opacity-0"
        }`}
      >
        <ul className="rounded-3xl bg-panel p-2 shadow-[0_24px_60px_-20px_rgba(24,22,23,0.35)] ring-1 ring-line">
          {items.map((it, i) => (
            <li key={it.title} className={i > 0 ? "border-t border-line" : ""}>
              <NavItemRow item={it} onPick={() => setOpen(false)} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

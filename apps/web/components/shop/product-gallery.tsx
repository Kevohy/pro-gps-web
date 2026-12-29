"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, X, ZoomIn } from "lucide-react";
import type { Product } from "@/lib/shop/types";
import { trapTab } from "@/lib/shop/focus-trap";
import { ProductMedia } from "@/components/shop/shop-ui";

/** Photo gallery: thumbnails, hover zoom on desktop, swipe on touch, fullscreen viewer. */
export function ProductGallery({ product }: { product: Product }) {
  const imgs = product.images;
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [full, setFull] = useState(false);
  const touch = useRef<number | null>(null);
  const n = imgs.length;
  const go = (d: number) => n > 1 && setI((v) => (v + d + n) % n);

  if (!n)
    return (
      <div className="overflow-hidden rounded-2xl border border-line">
        <ProductMedia product={product} sizes="(min-width: 1024px) 560px, 100vw" className="aspect-square" />
      </div>
    );

  const img = imgs[i];
  return (
    <div>
      <div
        className="photo-tile group relative overflow-hidden rounded-2xl border border-line bg-surface"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        <div
          className="relative aspect-square cursor-zoom-in"
          onMouseMove={(e) => {
            if (window.matchMedia("(hover: none)").matches) return;
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onMouseLeave={() => setZoom(null)}
          onClick={() => setFull(true)}
        >
          <Image
            key={img.src}
            src={img.src}
            alt={img.alt}
            fill
            priority
            sizes="(min-width: 1024px) 560px, 100vw"
            className={`${img.fit === "cover" ? `object-cover ${img.focus ?? ""}` : "object-contain p-[6%] mix-blend-multiply"} transition-transform duration-150 motion-reduce:transition-none`}
            style={zoom ? { transform: "scale(1.8)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          />
        </div>
        <span className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-1.5 rounded-full bg-panel/90 px-2.5 py-1 text-xs font-medium text-copy shadow-sm group-hover:opacity-0 [@media(hover:hover)]:inline-flex">
          <ZoomIn size={14} aria-hidden /> Hover to zoom
        </span>
        <button
          type="button"
          onClick={() => setFull(true)}
          aria-label="View photo full screen"
          className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full bg-panel/95 text-ink shadow-sm ring-1 ring-line hover:text-accent"
        >
          <Maximize2 size={18} aria-hidden />
        </button>
        {n > 1 && (
          <>
            <NavButton side="left" onClick={() => go(-1)} />
            <NavButton side="right" onClick={() => go(1)} />
            <p className="absolute bottom-3 right-3 rounded-full bg-panel/90 px-2.5 py-1 text-xs font-medium text-copy shadow-sm" aria-live="polite">
              {i + 1} / {n}
            </p>
          </>
        )}
      </div>

      {n > 1 && (
        <ul className="mt-3 flex gap-2.5" aria-label="Product photos">
          {imgs.map((m, k) => (
            <li key={m.src}>
              <button
                type="button"
                onClick={() => setI(k)}
                aria-label={`Show photo ${k + 1}`}
                aria-current={k === i}
                className={`relative block h-[72px] w-[72px] photo-tile overflow-hidden rounded-xl bg-surface ring-2 transition ${k === i ? "ring-brand" : "ring-transparent hover:ring-line"}`}
              >
                <Image src={m.src} alt="" fill sizes="72px" className={m.fit === "cover" ? `object-cover ${m.focus ?? ""}` : "object-contain p-1.5 mix-blend-multiply"} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {full && <Lightbox product={product} index={i} setIndex={setI} onClose={() => setFull(false)} />}
    </div>
  );
}

function NavButton({ side, onClick }: { side: "left" | "right"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      className={`absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-panel/95 text-ink shadow-sm ring-1 ring-line transition hover:text-accent sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 ${
        side === "left" ? "left-2" : "right-2"
      }`}
    >
      {side === "left" ? <ChevronLeft size={20} aria-hidden /> : <ChevronRight size={20} aria-hidden />}
    </button>
  );
}

function Lightbox({
  product,
  index,
  setIndex,
  onClose,
}: {
  product: Product;
  index: number;
  setIndex: (n: number) => void;
  onClose: () => void;
}) {
  const imgs = product.images;
  const n = imgs.length;
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const touch = useRef<number | null>(null);

  // Lock scrolling and move focus in once; give focus back to the opener on close.
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = "";
      prev?.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      trapTab(e, dialogRef.current);
      if (e.key === "ArrowRight" && n > 1) setIndex((index + 1) % n);
      if (e.key === "ArrowLeft" && n > 1) setIndex((index - 1 + n) % n);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, n, onClose, setIndex]);

  const img = imgs[index];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${product.name} photos`}
      ref={dialogRef}
      className="fixed inset-0 z-[90] flex flex-col bg-[#0b1220]/95 text-white"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current === null || n < 2) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 40) setIndex((index + (dx < 0 ? 1 : -1) + n) % n);
        touch.current = null;
      }}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <p className="text-sm text-white/80">{n > 1 ? `${index + 1} / ${n}` : product.name}</p>
        <button ref={closeRef} type="button" onClick={onClose} aria-label="Close full screen" className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10">
          <X size={24} aria-hidden />
        </button>
      </div>
      <div className="relative flex-1">
        <div className="absolute inset-4 sm:inset-10">
          <Image src={img.src} alt={img.alt} fill sizes="100vw" className="object-contain" />
        </div>
        {n > 1 && (
          <>
            <button type="button" onClick={() => setIndex((index - 1 + n) % n)} aria-label="Previous photo" className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20">
              <ChevronLeft size={24} aria-hidden />
            </button>
            <button type="button" onClick={() => setIndex((index + 1) % n)} aria-label="Next photo" className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20">
              <ChevronRight size={24} aria-hidden />
            </button>
          </>
        )}
      </div>
      <p className="px-4 pb-5 text-center text-sm text-white/70">{img.alt}</p>
    </div>
  );
}

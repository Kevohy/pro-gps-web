"use client";

import { Children, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

const INTERVAL = 6000;

/** Fades between its children. All slides share one grid cell, so the height never jumps. */
export function HeroSlider({
  children,
  labels,
}: {
  children: ReactNode;
  labels: string[];
}) {
  const slides = Children.toArray(children);
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [held, setHeld] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const go = (i: number) => setIndex((i + count) % count);

  useEffect(() => {
    if (!playing || held || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL);
    return () => clearTimeout(t);
  }, [index, playing, held, count]);

  const arrow =
    "absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-navy/50 text-white transition-colors hover:bg-gold hover:text-ink min-[1440px]:flex";

  return (
    <section
      data-dark
      aria-roledescription="carousel"
      aria-label="Protrack highlights"
      className="relative touch-pan-y overflow-clip bg-navy text-white"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        if (!start) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          go(index + (dx < 0 ? 1 : -1));
        }
      }}
    >
      <div className="grid">
        {slides.map((slide, i) => (
          <div
            key={labels[i]}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}: ${labels[i]}`}
            inert={i !== index}
            className={`relative isolate col-start-1 row-start-1 min-w-0 transition-opacity duration-700 motion-reduce:transition-none ${
              i === index ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            {slide}
          </div>
        ))}
      </div>

      <button type="button" aria-label="Previous slide" onClick={() => go(index - 1)} className={`${arrow} left-4`}>
        <ChevronLeft className="h-5 w-5" aria-hidden />
      </button>
      <button type="button" aria-label="Next slide" onClick={() => go(index + 1)} className={`${arrow} right-4`}>
        <ChevronRight className="h-5 w-5" aria-hidden />
      </button>

      <div className="absolute inset-x-0 bottom-1 z-10 flex items-center justify-center">
        {labels.map((label, i) => (
          <button
            key={label}
            type="button"
            aria-label={`Go to slide ${i + 1}: ${label}`}
            aria-current={i === index}
            onClick={() => go(i)}
            className="group flex h-6 min-w-8 items-center justify-center"
          >
            <span
              className={`block h-2 rounded-full transition-all ${
                i === index ? "w-6 bg-gold" : "w-2 bg-white/60 group-hover:bg-white"
              }`}
            />
          </button>
        ))}
        <button
          type="button"
          aria-label={playing ? "Pause slides" : "Play slides"}
          onClick={() => setPlaying((p) => !p)}
          className="flex h-6 w-8 items-center justify-center text-white/70 hover:text-white"
        >
          {playing ? <Pause className="h-3.5 w-3.5" aria-hidden /> : <Play className="h-3.5 w-3.5" aria-hidden />}
        </button>
      </div>
    </section>
  );
}

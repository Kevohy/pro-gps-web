"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { solutions } from "@/lib/site";

// To add a slide: drop an image in /public/slides and add an entry here.
type Slide =
  | {
      kind?: "hero";
      image: string;
      title: string;
      accent: string;
      subtitle: string;
      alt: string;
      bgDesktop?: string; // dark full-width background (landscape)
      bgMobile?: string; // dark background for phones (portrait)
    }
  | {
      kind: "feature";
      image: string; // desktop (landscape), text-free
      mobileImage: string; // phone (portrait), text-free
      title: string;
      accent: string;
      bullets: string[];
      alt: string;
    }
  | {
      kind: "banner";
      image: string; // desktop (landscape)
      mobileImage: string; // mobile (portrait)
      alt: string;
    };

const slides: Slide[] = [
  {
    image: "/globe.svg",
    title: "Welcome to",
    accent: "Protrack",
    subtitle: "The Global Leader in Professional GPS Tracking Solutions",
    alt: "Globe with tracked locations",
    bgDesktop: "/slides/welcome-bg-desktop-v2.png",
    bgMobile: "/slides/welcome-bg-mobile-v2.png",
  },
  {
    kind: "banner",
    image: "/slides/features-wide-v2.png",
    mobileImage: "/slides/features-bg-mobile-v1.png",
    alt: "Protrack distributor management features and user track functions, shown on two phone screens",
  },
  {
    kind: "feature",
    image: "/slides/trackers-bg-desktop-v1.png",
    mobileImage: "/slides/trackers-bg-mobile-v1.png",
    title: "Variety GPS Tracker",
    accent: "Suitable for different scenarios",
    bullets: [
      "More than 8 years industry experience",
      "Users from 150+ countries",
      "All 5 stars reputations and reviews",
    ],
    alt: "Protrack GPS trackers: VT05R, VT08F, VT03E, OBD6F and Q20",
  },
];

const INTERVAL = 6000;

export function Hero() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  // user-controlled pause (WCAG 2.2.2): stops auto-advance until pressed again
  const [stopped, setStopped] = useState(false);
  const count = slides.length;
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [height, setHeight] = useState<number | undefined>();

  const touch = useRef<{ x: number; y: number } | null>(null);

  const go = useCallback((i: number) => setIndex((i + count) % count), [count]);

  useEffect(() => {
    if (paused || stopped) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setIndex((i) => (i + 1) % count), INTERVAL);
    return () => clearTimeout(t);
  }, [index, paused, stopped, count]);

  // Every slide uses the first slide's height, so the page never jumps
  // when the slider changes slide.
  useEffect(() => {
    const first = slideRefs.current[0];
    const active = slideRefs.current[index];
    if (!first || !active) return;
    const update = () => {
      setHeight(first.offsetHeight);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(first);
    ro.observe(active);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [index]);

  const darkSlide = slides[index].kind !== undefined && slides[index].kind !== "hero";

  return (
    <section
      id="top"
      className="relative isolate touch-pan-y overflow-clip bg-white"
      aria-roledescription="carousel"
      aria-label="Protrack highlights"
      onTouchStart={(e) => {
        const t = e.touches[0];
        touch.current = { x: t.clientX, y: t.clientY };
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        const start = touch.current;
        touch.current = null;
        setPaused(false);
        if (!start) return;
        const t = e.changedTouches[0];
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        // horizontal swipe: left = next slide, right = previous slide
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) {
          go(index + (dx < 0 ? 1 : -1));
        }
      }}
      onTouchCancel={() => {
        touch.current = null;
        setPaused(false);
      }}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* soft background wash */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(60%_50%_at_50%_100%,var(--color-brand-50),transparent_70%),radial-gradient(40%_40%_at_85%_10%,var(--color-navy-50),transparent_70%)]"
      />

      <div
        className="relative min-h-[max(135vw,430px)] transition-[height] duration-500 md:min-h-[358px] lg:min-h-[calc(31.5vw+56px)]"
        style={height ? { height } : undefined}
      >
        {slides.map((s, i) => {
          const active = i === index;
          if (s.kind === "feature") {
            return (
              <div
                key={s.image}
                ref={(el) => {
                  slideRefs.current[i] = el;
                }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                aria-hidden={!active}
                inert={!active}
                className={`absolute inset-x-0 top-0 h-full overflow-clip bg-[#3a1c06] transition-opacity duration-700 ${
                  active ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
              >
                <div className="absolute inset-x-0 top-0 bottom-0 translate-y-8 md:translate-y-0 md:top-12 lg:top-14">
                  <Image
                    src={s.image}
                    alt={s.alt}
                    fill
                    sizes="100vw"
                    className="hidden object-cover object-right md:block"
                  />
                  <Image
                    src={s.mobileImage}
                    alt={s.alt}
                    fill
                    sizes="100vw"
                    className="object-cover object-bottom md:hidden"
                  />
                </div>
                <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-start px-5 pt-[3.75rem] sm:px-8 md:justify-center md:pt-14">
                  <div className="md:max-w-[48%]">
                    <h2 className="text-[1.55rem] font-bold uppercase leading-[1.02] tracking-tight text-white sm:text-4xl lg:text-[min(3.25rem,3.3vw)]">
                      {s.title}
                      <span className="mt-1.5 block text-[0.6em] leading-tight tracking-wide text-gold">{s.accent}</span>
                    </h2>
                    <ul className="mt-2.5 space-y-1 text-xs font-semibold text-white sm:mt-6 sm:space-y-3 sm:text-xl lg:text-[min(1.6rem,1.7vw)]">
                      {s.bullets.map((b) => (
                        <li key={b} className="flex items-start gap-3">
                          <svg
                            viewBox="0 0 24 24"
                            className="mt-0.5 h-[1.2em] w-[1.2em] shrink-0 text-gold"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden
                          >
                            <circle cx="12" cy="12" r="10" />
                            <path d="M7.5 12.5l3 3 6-6.5" />
                          </svg>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          }
          if (s.kind === "banner") {
            return (
              <div
                key={s.image}
                ref={(el) => {
                  slideRefs.current[i] = el;
                }}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}`}
                aria-hidden={!active}
                inert={!active}
                className={`absolute inset-x-0 top-0 flex h-full items-center bg-navy pt-12 transition-opacity duration-700 lg:pt-14 ${
                  active ? "opacity-100" : "pointer-events-none opacity-0"
                }`}
              >
                {/* picture continues behind the glass header */}
                <Image
                  src={s.image}
                  alt=""
                  aria-hidden
                  fill
                  sizes="100vw"
                  className="hidden object-cover object-top md:block"
                />
                {/* phone: text-free artwork (2:3) with live text on top */}
                <div className="absolute inset-x-0 top-0 aspect-[2/3] -translate-y-[2%] md:hidden">
                  <Image
                    src={s.mobileImage}
                    alt={s.alt}
                    fill
                    sizes="100vw"
                    className="object-cover"
                  />
                  <div className="absolute left-[38%] right-[3%] top-[23%] text-white">
                    <h2 className="text-[clamp(0.85rem,4.3vw,1.5rem)] font-bold leading-[1.05] text-gold">
                      Distributor Oriented Management Features
                    </h2>
                    <ul className="mt-[2.2vw] space-y-[1.2vw] text-[clamp(0.58rem,2.75vw,0.95rem)] font-medium leading-tight">
                      <li>Quickly create account and sell devices to it</li>
                      <li>Providing services and control them without a contract</li>
                    </ul>
                  </div>
                  <div className="absolute bottom-[26%] left-[4%] right-[40%] text-white">
                    <h2 className="text-[clamp(0.85rem,4.3vw,1.5rem)] font-bold leading-[1.05] text-gold">
                      User Oriented Track Functions
                    </h2>
                    <ul className="mt-[2.2vw] space-y-[1.2vw] text-[clamp(0.58rem,2.75vw,0.95rem)] font-medium leading-tight">
                      <li>Real-time monitor and history backtracking</li>
                      <li>Engine On/Off and Geo-fence In/Out notification</li>
                    </ul>
                  </div>
                </div>
                <Image
                  src={s.image}
                  alt={s.alt}
                  width={1942}
                  height={809}
                  sizes="100vw"
                  className="relative hidden w-full object-cover object-[50%_40%] md:block md:h-full"
                />
              </div>
            );
          }
          return (
            <div
              key={s.image}
              ref={(el) => {
                slideRefs.current[i] = el;
              }}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={!active}
              inert={!active}
              className={`absolute inset-x-0 top-0 transition-opacity duration-700 ${
                active ? "opacity-100" : "pointer-events-none opacity-0"
              }`}
            >
              {s.bgDesktop && (
                <Image
                  src={s.bgDesktop}
                  alt=""
                  aria-hidden
                  fill
                  priority
                  sizes="100vw"
                  className="-z-10 hidden object-cover object-center md:block"
                />
              )}
              {s.bgMobile && (
                <Image
                  src={s.bgMobile}
                  alt=""
                  aria-hidden
                  fill
                  priority
                  sizes="100vw"
                  className="-z-10 object-cover object-bottom md:hidden"
                />
              )}

              {/* image + orange ring */}
              <div
                aria-hidden
                className={`pointer-events-none absolute left-1/2 top-[40%] -z-10 aspect-square w-[150vw] max-w-[860px] -translate-x-1/2 sm:top-[36%] sm:w-[110vw] lg:top-[33%] ${s.bgDesktop ? "hidden" : ""}`}
              >
                <svg
                  viewBox="0 0 600 600"
                  className="absolute -inset-[6%] h-[112%] w-[112%] animate-spin-slow"
                >
                  <defs>
                    <linearGradient id={`ringGrad-${i}`} x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0" stopColor="#FF9300" stopOpacity="0" />
                      <stop offset="0.5" stopColor="#FF9300" stopOpacity="0.85" />
                      <stop offset="1" stopColor="#FF9300" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="300"
                    cy="300"
                    r="290"
                    fill="none"
                    stroke="#FF9300"
                    strokeOpacity="0.18"
                    strokeWidth="1"
                  />
                  <path
                    d="M300 10 A290 290 0 0 1 590 300 A290 290 0 0 1 430 560"
                    fill="none"
                    stroke={`url(#ringGrad-${i})`}
                    strokeWidth="22"
                    strokeLinecap="round"
                  />
                  <circle cx="152" cy="52" r="7" fill="#f5c79a" className="animate-float-dot" />
                  <circle cx="520" cy="150" r="5" fill="#FF9300" fillOpacity="0.6" />
                  <circle cx="470" cy="455" r="10" fill="#ffb27a" className="animate-float-dot" />
                </svg>
                <Image
                  src={s.image}
                  alt={s.alt}
                  fill
                  priority={i === 0}
                  sizes="(max-width: 640px) 150vw, 860px"
                  className="object-contain"
                />
              </div>

              <div className="mx-auto flex min-h-[max(135vw,430px)] max-w-7xl flex-col items-center px-5 pb-8 pt-28 text-center sm:px-8 md:min-h-[358px] md:pt-28 lg:min-h-[calc(31.5vw+56px)] lg:pt-28">
                {i === 0 ? (
                  <h1 className="text-[2.6rem] font-bold uppercase leading-[0.95] tracking-tight text-white sm:text-6xl md:text-7xl lg:whitespace-nowrap lg:text-[min(5.5rem,5.4vw)]">
                    {s.title} <span className="block text-gold md:inline">{s.accent}</span>
                  </h1>
                ) : (
                  <h2 className="text-[2.6rem] font-bold uppercase leading-[0.95] tracking-tight text-ink sm:text-6xl md:text-7xl lg:text-[min(6.25rem,7vw)]">
                    {s.title} <span className="block text-gold">{s.accent}</span>
                  </h2>
                )}

                <p className="mt-6 max-w-2xl text-lg font-semibold text-white/90 sm:text-2xl lg:text-[2rem] lg:leading-snug">
                  {s.subtitle}
                </p>

                <ul className="mt-8 grid w-full max-w-sm grid-cols-2 gap-3 sm:flex sm:max-w-none sm:flex-wrap sm:justify-center sm:gap-4">
                  {solutions.map((sol) => (
                    <li key={sol.label}>
                      <Link
                        href={sol.href}
                        className="flex h-full min-h-11 items-center justify-center rounded-full border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-medium text-white shadow-sm backdrop-blur transition-colors hover:bg-gold hover:text-ink sm:px-7 sm:py-3 sm:text-base"
                      >
                        {sol.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </div>

      {/* controls */}
      <button
        type="button"
        onClick={() => go(index - 1)}
        aria-label="Previous slide"
        className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-ink/15 bg-white/90 text-ink shadow-sm transition-colors hover:border-brand hover:text-brand sm:flex"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>
      <button
        type="button"
        onClick={() => go(index + 1)}
        aria-label="Next slide"
        className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-ink/15 bg-white/90 text-ink shadow-sm transition-colors hover:border-brand hover:text-brand sm:flex"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>

      <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-0.5">
        <button
          type="button"
          onClick={() => setStopped((v) => !v)}
          aria-label={stopped ? "Play slideshow" : "Pause slideshow"}
          className="mr-1 flex h-11 w-11 items-center justify-center rounded-full text-white"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-black/40 backdrop-blur">
            {stopped ? (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
                <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
              </svg>
            )}
          </span>
        </button>
        {slides.map((s, i) => (
          <button
            key={s.image}
            type="button"
            onClick={() => go(i)}
            aria-label={`Go to slide ${i + 1}`}
            aria-current={i === index}
            className="group flex h-11 min-w-11 items-center justify-center px-1.5"
          >
            <span
              className={`block h-2.5 rounded-full transition-all ${
                i === index
                  ? "w-8 bg-gold"
                  : darkSlide
                    ? "w-2.5 bg-white/60 group-hover:bg-white"
                    : "w-2.5 bg-white/50 group-hover:bg-white/80"
              }`}
            />
          </button>
        ))}
      </div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {`Slide ${index + 1} of ${count}`}
      </div>
    </section>
  );
}

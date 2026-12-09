"use client";

import { useEffect } from "react";

/**
 * Scroll-reveal for every `.reveal` element. Mount once per page.
 *
 * Content is visible by default. Only after this component has actually run
 * do we add `html.js` (which enables the hidden-until-revealed styles), so if
 * scripts fail to load on a device, nothing gets stuck invisible.
 */
export function RevealObserver() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) return;

    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));

    // Anything already on screen stays visible (no flicker), then enable hiding.
    const vh = window.innerHeight;
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (r.top < vh && r.bottom > 0) el.classList.add("is-visible");
    }
    document.documentElement.classList.add("js");

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    els.filter((el) => !el.classList.contains("is-visible")).forEach((el) => io.observe(el));

    return () => {
      io.disconnect();
    };
  }, []);

  return null;
}

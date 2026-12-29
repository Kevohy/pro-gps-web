"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

const toTop = () => window.scrollTo({ top: 0, left: 0, behavior: "instant" });

/**
 * Every page opens at the top.
 * - Turns off the browser's own scroll restoration (reload, back, forward).
 * - Scrolls to the top on each route change, unless the link targets a #section.
 * Runs again after the page settles, so Next.js's own scroll cannot leave it part-way down.
 */
export function ScrollToTop() {
  const pathname = usePathname();

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  }, []);

  useEffect(() => {
    if (window.location.hash) return;
    toTop();
    const raf = requestAnimationFrame(toTop);
    const t1 = setTimeout(toTop, 60);
    const t2 = setTimeout(toTop, 250);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [pathname]);

  return null;
}

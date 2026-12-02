"use client";

import { useEffect, useState } from "react";
import { Menu, X, Phone } from "lucide-react";
import { navLinks, contact } from "@/lib/site";

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
    <header
      className={`sticky top-0 z-50 bg-white/90 backdrop-blur transition-shadow ${
        scrolled ? "shadow-[0_1px_0_var(--color-line)]" : ""
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8 lg:h-20">
        <a
          href="#top"
          className="text-2xl font-extrabold tracking-tight text-brand lg:text-[1.75rem]"
          aria-label="Protrack GPS home"
        >
          PROTRACK
        </a>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-8">
            {navLinks.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  className="text-[15px] font-medium text-ink/80 transition-colors hover:text-brand"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <a
            href={`tel:${contact.phoneHref}`}
            className="flex items-center gap-2 text-sm font-medium text-ink/80 hover:text-brand"
          >
            <Phone className="h-4 w-4 text-brand" aria-hidden />
            {contact.phone}
          </a>
          <a
            href="#contact"
            className="rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
          >
            Get a Quote
          </a>
        </div>

        <button
          type="button"
          className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-surface lg:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>
    </header>

      <div
        id="mobile-menu"
        className={`fixed inset-x-0 top-16 bottom-0 z-50 overflow-y-auto bg-white px-5 pb-8 pt-4 transition-[opacity,visibility] duration-200 lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <nav aria-label="Mobile">
          <ul className="divide-y divide-line">
            {navLinks.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="block py-4 text-lg font-medium text-ink hover:text-brand"
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-8 grid gap-3">
          <a
            href="#contact"
            onClick={() => setOpen(false)}
            className="rounded-full bg-brand px-5 py-3.5 text-center font-semibold text-white"
          >
            Get a Quote
          </a>
          <a
            href={`tel:${contact.phoneHref}`}
            className="flex items-center justify-center gap-2 rounded-full border border-line px-5 py-3.5 font-medium"
          >
            <Phone className="h-4 w-4 text-brand" aria-hidden />
            {contact.phone}
          </a>
        </div>
      </div>
    </>
  );
}

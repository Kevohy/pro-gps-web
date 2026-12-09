"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { ChevronDown } from "lucide-react";
import { navLinks } from "@/lib/site";
import { navMenus } from "@/lib/business";
import { NavDropdown, NavItemRow } from "@/components/business/nav-dropdown";

// Business pages show the Products / Resources / About menus
const BUSINESS_PATHS = ["/gps-supplier", "/gps-trackers", "/iot-sim-card"];

/** solid: sticky opaque bar for inner pages (home uses the fixed glass bar over the slider). */
export function SiteHeader({ solid = false }: { solid?: boolean } = {}) {
  const pathname = usePathname();
  const business = BUSINESS_PATHS.includes(pathname);
  const isActive = (href: string) =>
    pathname === href || (href === "/gps-supplier" && business);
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
      className={`${solid ? "sticky" : "fixed inset-x-0"} top-0 z-50 border-b border-white/15 backdrop-blur-xl backdrop-saturate-150 transition-[background-color,box-shadow] duration-300 ${
        solid ? "bg-navy" : "bg-navy/60"
      } ${
        scrolled
          ? "bg-navy/75 shadow-[0_8px_30px_rgba(0,0,0,0.25)]"
          : "shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]"
      }`}
    >
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-between px-5 sm:px-8 lg:h-14">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center"
          aria-label="Protrack GPS home"
        >
          <Image
            src="/logo.png"
            alt="Protrack"
            width={200}
            height={31}
            priority
            className="h-6 w-auto lg:h-7"
          />
        </Link>

        {business && (
          <nav aria-label="Main" className="hidden lg:block">
            <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/10 p-1">
              {navMenus.map((m, i) => (
                <NavDropdown
                  key={m.label}
                  label={m.label}
                  items={m.items}
                  dark
                  align={i === navMenus.length - 1 ? "right" : "center"}
                />
              ))}
              <a
                href="#contact"
                className="inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-medium text-white/90 transition-colors hover:bg-gold hover:text-ink"
              >
                Contact
              </a>
            </div>
          </nav>
        )}

        <nav aria-label="Main" className={`hidden ${business ? "" : "lg:block"}`}>
          <ul className="flex items-center gap-1 rounded-full border border-white/10 bg-white/10 p-1">
            {navLinks.map((l) => (
              <li key={l.label}>
                <Link
                  href={l.href}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={`flex min-h-11 items-center rounded-full px-5 text-[15px] font-medium transition-colors hover:bg-gold hover:text-ink focus-visible:bg-gold focus-visible:text-ink focus-visible:outline-none ${
                    isActive(l.href) ? "bg-gold text-ink" : "text-white/90"
                  }`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <button
          type="button"
          className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/10 lg:hidden"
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
        className={`fixed inset-x-0 top-12 bottom-0 z-50 overflow-y-auto bg-navy px-5 pb-8 pt-4 transition-[opacity,visibility] duration-200 lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <nav aria-label="Mobile">
          {business && (
            <div className="mb-5 space-y-3">
              {navMenus.map((m, mi) => (
                <details
                  key={m.label}
                  open={mi === 0}
                  className="group overflow-hidden rounded-2xl bg-white"
                >
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 text-[17px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                    {m.label}
                    <ChevronDown
                      className="h-5 w-5 text-brand transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <ul className="border-t border-line">
                    {m.items.map((it, i) => (
                      <li
                        key={it.title}
                        className={i > 0 ? "border-t border-line" : ""}
                      >
                        <NavItemRow
                          item={it}
                          onPick={() => setOpen(false)}
                          compact
                        />
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          )}
          <ul className="divide-y divide-white/10">
            {navLinks.map((l) => (
              <li key={l.label}>
                <Link
                  href={l.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(l.href) ? "page" : undefined}
                  className={`block py-4 text-lg font-medium hover:text-brand ${
                    isActive(l.href) ? "text-gold" : "text-white"
                  }`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </>
  );
}

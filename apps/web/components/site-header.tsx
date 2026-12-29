"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { navMenus } from "@/lib/business";
import { NavDropdown, NavItemRow } from "@/components/business/nav-dropdown";
import { ThemeToggle } from "@/components/theme-toggle";
import { HeaderCart } from "@/components/shop/shop-chrome";
import { shopMenu } from "@/lib/shop/categories";
import { ordersEnabled } from "@/lib/orders/flag";

// Top button: Track My Order once online orders are on, otherwise Contact us.
const topCta = ordersEnabled ? { href: "/track-order", label: "Track My Order" } : { href: "#contact", label: "Contact us" };

const contactCls =
  "items-center justify-center rounded-xl bg-brand font-semibold text-navy transition-colors hover:bg-action-hover";

/** Top bar used on every page: logo, menus, dark mode and contact.
 *  The Home link shows on every page except the home page. */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const path = usePathname();
  const showHome = path !== "/";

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
      {/* Solid at the top, translucent in the selected theme when scrolled. */}
      <header
        className={`sticky top-0 z-50 border-b transition-colors duration-300 ${
          scrolled && !open
            ? "border-line bg-page/95 shadow-md backdrop-blur-xl"
            : "border-line bg-page"
        }`}
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-1 px-4 sm:gap-3 sm:px-8 lg:h-[72px]">
          <Link
            href="/"
            className="inline-flex min-h-11 shrink-0 items-center"
            aria-label="Protrack GPS home"
          >
            <Image
              src="/logo.svg"
              alt="Protrack"
              width={319}
              height={47}
              priority
              className="h-auto w-[min(36vw,162px)] min-[400px]:w-[min(42vw,162px)] lg:w-[152px] xl:w-[166px]"
            />
          </Link>

          <nav aria-label="Main" className="hidden lg:block">
            <div className="flex items-center gap-0 xl:gap-1 2xl:gap-2">
              {showHome && (
                <Link
                  href="/"
                  className="hidden min-h-11 items-center rounded-lg px-1.5 text-[15px] font-semibold text-ink transition-colors hover:text-accent xl:inline-flex xl:px-3 2xl:px-4"
                >
                  Home
                </Link>
              )}
              {navMenus.map((m) => (
                <NavDropdown key={m.label} label={m.label} items={m.items} />
              ))}
              <NavDropdown label="Shop" items={shopMenu} />
            </div>
          </nav>

          <div className="flex items-center gap-0.5 min-[360px]:gap-1 sm:gap-2 xl:gap-3 2xl:gap-4">
            <ThemeToggle />
            <HeaderCart />
            <Link
              href={topCta.href}
              className={`hidden min-h-11 whitespace-nowrap px-4 text-[15px] sm:inline-flex lg:px-3 lg:text-sm ${contactCls}`}
            >
              {topCta.label}
            </Link>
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
        </div>
      </header>

      <div
        id="mobile-menu"
        className={`fixed inset-x-0 top-14 bottom-0 z-50 overflow-y-auto bg-surface px-5 pb-8 pt-4 transition-[opacity,visibility] duration-200 sm:px-8 lg:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <nav aria-label="Mobile" className="space-y-3">
          {showHome && (
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="flex min-h-14 items-center rounded-2xl bg-panel px-4 text-[17px] font-semibold text-ink"
            >
              Home
            </Link>
          )}
          {[{ label: "Shop", items: shopMenu }, ...navMenus].map((m) => (
            <details
              key={m.label}
              name="mobile-menu"
              className="group overflow-hidden rounded-2xl bg-panel"
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 text-[17px] font-semibold text-ink [&::-webkit-details-marker]:hidden">
                {m.label}
                <ChevronDown
                  className="h-5 w-5 text-accent transition-transform group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <ul className="border-t border-line">
                {m.items.map((it, i) => (
                  <li
                    key={it.title}
                    className={i > 0 ? "border-t border-line" : ""}
                  >
                    <NavItemRow item={it} onPick={() => setOpen(false)} compact />
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </nav>
        <Link
          href={topCta.href}
          onClick={() => setOpen(false)}
          className={`mt-5 flex min-h-12 text-base ${contactCls}`}
        >
          {topCta.label}
        </Link>
      </div>
    </>
  );
}

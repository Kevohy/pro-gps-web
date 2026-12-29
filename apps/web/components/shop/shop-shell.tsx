import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { PageTopBar } from "@/components/page-top-bar";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
import { RevealObserver } from "@/components/reveal-observer";

/** Page frame for every shop page: the site header, main landmark and footer. */
export function ShopShell({ children, barSpace }: { children: React.ReactNode; barSpace?: boolean }) {
  return (
    <>
      <PageTopBar />
      <main id="main" tabIndex={-1} className="min-h-[60vh] bg-page">
        {children}
      </main>
      <SiteFooter />
      {/* Room for the fixed phone action bar so it never covers the footer. */}
      {barSpace && <div className="h-[76px] lg:hidden" aria-hidden />}
      <BackToTop />
      <RevealObserver />
    </>
  );
}

export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
      <ol className="flex flex-wrap items-center gap-1">
        <li>
          <Link href="/" className="inline-flex min-h-8 items-center hover:text-accent">Home</Link>
        </li>
        {items.map((it, i) => (
          <li key={it.name} className="inline-flex items-center gap-1">
            <ChevronRight size={14} aria-hidden />
            {it.href && i < items.length - 1 ? (
              <Link href={it.href} className="inline-flex min-h-8 items-center hover:text-accent">{it.name}</Link>
            ) : (
              <span aria-current="page" className="font-medium text-copy">{it.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Small heading block used at the top of cart, checkout, booking, compare and wishlist. */
export function ShopPageHead({ title, crumbs, children }: { title: string; crumbs: { name: string; href?: string }[]; children?: React.ReactNode }) {
  return (
    <div className="border-b border-line bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-5 min-[400px]:px-5 sm:px-8 sm:py-7">
        <Breadcrumbs items={crumbs} />
        <h1 className="mt-1.5 text-[clamp(1.6rem,6vw,2.25rem)] font-bold leading-tight tracking-tight text-ink">{title}</h1>
        {children}
      </div>
    </div>
  );
}

/** Notice shown on every page that uses demonstration data or cannot yet take orders. */
export function PreviewNotice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl border border-dashed border-brand/60 bg-brand-50 px-3.5 py-2.5 text-[13px] leading-relaxed text-ink">
      <span className="mt-0.5 shrink-0 rounded bg-brand px-1.5 text-[11px] font-bold uppercase tracking-wide text-navy">Preview</span>
      <span>{children}</span>
    </p>
  );
}

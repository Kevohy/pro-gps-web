import Link from "next/link";
import { ChevronRight, MessageCircle } from "lucide-react";
import { whatsapp } from "@/lib/personal";
import { formatKsh } from "@/lib/shop/catalog";
import type { Product } from "@/lib/shop/types";
import { ProductMedia } from "@/components/shop/shop-ui";
import { PackageActions } from "@/components/shop/package-actions";

/**
 * Shop grid card: image, name, price and actions only. All details live on the
 * product page. Products with options (the vehicle alarm) send the customer to
 * the product page to choose one before buying.
 */
export function ShopCard({ product, priority, headingLevel = 2 }: { product: Product; priority?: boolean; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  const href = `/shop/${product.slug}`;
  const hasOptions = !!product.options && product.options.length > 1;
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-panel transition-shadow duration-200 hover:shadow-[0_18px_44px_-24px_rgba(16,24,40,0.45)]">
      <Link href={href} tabIndex={-1} aria-hidden className="block">
        <ProductMedia
          product={product}
          priority={priority}
          sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 92vw"
          className="aspect-[4/3] transition-transform duration-500 group-hover:scale-[1.02]"
        />
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <H className="text-lg font-semibold leading-snug text-ink">
          <Link href={href} className="hover:text-accent">
            {product.name}
          </Link>
        </H>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-ink">
          {product.price === undefined ? (
            <span className="text-xl font-bold">Price on request</span>
          ) : (
            <>
              {hasOptions && <span className="text-sm text-copy">From</span>}
              <span className="text-xl font-bold tabular-nums">{formatKsh(product.price)}</span>
              {product.was && (
                <span className="text-sm text-muted line-through">
                  <span className="sr-only">Was </span>
                  {formatKsh(product.was)}
                </span>
              )}
            </>
          )}
        </p>
        <div className="mt-auto pt-5">
          {product.price === undefined ? (
            <a
              href={whatsapp(`Hi Protrack GPS, I'd like a quote for the ${product.name}.`)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-ink px-4 text-[15px] font-semibold text-page transition-colors hover:bg-accent hover:text-white"
            >
              <MessageCircle size={18} aria-hidden /> Get a quote
            </a>
          ) : hasOptions ? (
            <Link
              href={href}
              className="inline-flex min-h-12 w-full items-center justify-center gap-1 rounded-xl bg-ink px-4 text-[15px] font-semibold text-page transition-colors hover:bg-accent hover:text-white"
            >
              Choose options <ChevronRight size={17} aria-hidden />
            </Link>
          ) : (
            <PackageActions slug={product.slug} name={product.name} />
          )}
        </div>
      </div>
    </article>
  );
}

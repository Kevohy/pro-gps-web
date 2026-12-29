import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, orgRef, pageMeta, siteUrl } from "@/lib/seo";
import { allProducts, getProduct, relatedProducts } from "@/lib/shop/catalog";
import { categoryName } from "@/lib/shop/categories";
import { ShopShell, Breadcrumbs, PreviewNotice } from "@/components/shop/shop-shell";
import { ProductGallery } from "@/components/shop/product-gallery";
import { BuyBox } from "@/components/shop/buy-box";
import { ProductDetails } from "@/components/shop/product-details";
import { ShopCard } from "@/components/shop/shop-card";
import { productTitle } from "@/components/shop/shop-ui";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return allProducts().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = getProduct(slug);
  if (!p) return {};
  const meta = pageMeta({
    title: `${productTitle(p)}${p.price !== undefined && !p.demo ? ` – KSh ${p.price.toLocaleString("en-KE")}` : ""}`,
    description: p.summary,
    path: `/shop/${p.slug}`,
    keywords: [p.name, p.model ?? "", categoryName(p.category), "Kenya"].filter(Boolean),
  });
  // Demo items are for local review only: keep them out of search results.
  return p.demo ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const p = getProduct(slug);
  if (!p) notFound();
  const related = relatedProducts(p);
  const cat = categoryName(p.category);

  const jsonLd: object[] = [breadcrumbJsonLd([{ name: "Shop", path: "/shop" }, { name: p.name, path: `/shop/${p.slug}` }])];
  if (!p.demo && p.price !== undefined) {
    jsonLd.push({
      "@context": "https://schema.org",
      "@type": "Product",
      name: p.name,
      description: p.summary,
      image: p.images.map((i) => `${siteUrl}${i.src}`),
      brand: { "@type": "Brand", name: "Protrack GPS" },
      category: cat,
      offers: {
        "@type": "Offer",
        price: p.price,
        priceCurrency: "KES",
        availability: "https://schema.org/InStock",
        url: `${siteUrl}/shop/${p.slug}`,
        seller: orgRef,
      },
    });
  }

  return (
    <ShopShell barSpace>
      <JsonLd data={jsonLd} />
      <div>
        <div className="mx-auto max-w-7xl px-4 pt-4 min-[400px]:px-5 sm:px-8 sm:pt-6">
          <Breadcrumbs
            items={[
              { name: "Shop", href: "/shop" },
              { name: cat, href: `/shop?category=${p.category}` },
              { name: p.model ?? p.name },
            ]}
          />
          {p.demo && (
            <div className="mt-3">
              <PreviewNotice>
                This product uses <strong>demonstration data</strong>: price, stock and specifications are samples for review and will be replaced before launch.
              </PreviewNotice>
            </div>
          )}

          <div className="mt-4 grid gap-7 lg:mt-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-12">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <ProductGallery product={p} />
            </div>
            <BuyBox product={p} />
          </div>

          <div className="mt-10 sm:mt-14">
            <ProductDetails product={p} />
          </div>
        </div>

        {related.length > 0 && (
          <section aria-labelledby="related-title" className="mt-14 border-t border-line bg-surface py-10 sm:py-14">
            <div className="mx-auto max-w-7xl px-4 min-[400px]:px-5 sm:px-8">
              <div className="flex items-end justify-between gap-4">
                <h2 id="related-title" className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Other products</h2>
                <Link href="/shop" className="min-h-11 content-center text-sm font-semibold text-accent hover:underline">View all</Link>
              </div>
              <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
                {related.map((r) => (
                  <li key={r.slug}>
                    <ShopCard product={r} headingLevel={3} />
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </ShopShell>
  );
}

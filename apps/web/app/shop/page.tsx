import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, orgRef, pageMeta, siteUrl } from "@/lib/seo";
import { ShopShell, Breadcrumbs } from "@/components/shop/shop-shell";
import { allProducts } from "@/lib/shop/catalog";
import { ShopCard } from "@/components/shop/shop-card";

export const metadata: Metadata = pageMeta({
  title: "Buy a GPS Tracker in Kenya: Car, Motorbike and Alarm",
  description:
    "Car GPS tracker packages from KSh 6,999 with free installation anywhere in Kenya, a motorbike GPS tracker for KSh 6,999 and a vehicle alarm system from KSh 5,000. Free Protrack app for Android and iPhone.",
  path: "/shop",
  keywords: ["buy GPS tracker Kenya", "motorbike GPS tracker Kenya", "vehicle alarm system Kenya", "car tracker price Kenya", "GPS tracker shop Nairobi", "Protrack GPS shop"],
});

export default function ShopPage() {
  const items = allProducts();

  return (
    <ShopShell>
      <JsonLd
        data={[
          breadcrumbJsonLd([{ name: "Shop", path: "/shop" }]),
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            itemListElement: items
              .filter((product) => product.price !== undefined)
              .map((product, i) => ({
                "@type": "ListItem",
                position: i + 1,
                item: {
                  "@type": "Product",
                  name: product.name,
                  description: product.summary,
                  image: product.images.map((im) => `${siteUrl}${im.src}`),
                  brand: { "@type": "Brand", name: "Protrack GPS" },
                  offers: {
                    "@type": "Offer",
                    price: product.price,
                    priceCurrency: "KES",
                    availability: "https://schema.org/InStock",
                    url: `${siteUrl}/shop/${product.slug}`,
                    seller: orgRef,
                  },
                },
              })),
          },
        ]}
      />

      <div className="mx-auto max-w-7xl px-4 pb-16 pt-4 min-[400px]:px-5 sm:px-8 sm:pt-6">
        <Breadcrumbs items={[{ name: "Shop" }]} />
        <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
          <h1 className="text-[clamp(1.75rem,5vw,2.4rem)] font-bold tracking-tight text-ink">Shop</h1>
          <p className="text-sm text-copy">{items.length} products</p>
        </div>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {items.map((product, i) => (
            <li key={product.slug}>
              <ShopCard product={product} priority={i < 3} />
            </li>
          ))}
        </ul>
      </div>
    </ShopShell>
  );
}

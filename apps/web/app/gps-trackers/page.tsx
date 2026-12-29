import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, orgRef, pageMeta, siteUrl } from "@/lib/seo";
import { trackerProducts } from "@/lib/trackers";

import { PageTopBar } from "@/components/page-top-bar";
import {
  TrackersHero,
  TrackersUseCases,
  TrackersProducts,
  TrackersSoftware,
  TrackersOem,
} from "@/components/trackers/tracker-sections";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
import { RevealObserver } from "@/components/reveal-observer";

export const metadata: Metadata = pageMeta({
  title: "GPS Trackers in Kenya: Vehicle and OBD",
  description:
    "Protrack 4G GPS trackers for cars, trucks, cargo, school buses and e-scooters: VT08F, VT03SF and OBD6F at factory prices, with OEM options.",
  path: "/gps-trackers",
  keywords: [
    "GPS trackers Kenya",
    "4G GPS tracker",
    "OBD GPS tracker",
    "asset tracker Kenya",
    "VT08F",
    "OBD6F",
  ],
});

export default function GpsTrackersPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([{ name: "GPS Trackers", path: "/gps-trackers" }]),
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Protrack GPS trackers",
            itemListElement: trackerProducts.map((p, i) => ({
              "@type": "ListItem",
              position: i + 1,
              item: {
                "@type": "Product",
                name: `${p.model} ${p.name}`,
                model: p.model,
                image: `${siteUrl}${p.image}`,
                description: `${p.name}: ${p.tags.join(", ")}.`,
                brand: { "@type": "Brand", name: "Protrack GPS" },
                manufacturer: orgRef,
              },
            })),
          },
        ]}
      />
      <PageTopBar />
      <main id="main" tabIndex={-1}>
        <TrackersHero />
        <TrackersUseCases />
        <TrackersProducts />
        <TrackersSoftware />
        <TrackersOem />
      </main>
      <SiteFooter />
      <BackToTop />
      <RevealObserver />
    </>
  );
}

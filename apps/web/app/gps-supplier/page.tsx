import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, orgRef, pageMeta, siteUrl } from "@/lib/seo";

import { PageTopBar } from "@/components/page-top-bar";
import {
  SupplierHero,
  SupplierModels,
  SupplierOneStop,
  SupplierCustom,
  SupplierProducts,
  SupplierStart,
} from "@/components/business/business-sections";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
import { RevealObserver } from "@/components/reveal-observer";

export const metadata: Metadata = pageMeta({
  title: "GPS Supplier in Kenya: Start a GPS Business",
  description:
    "Become a Protrack GPS dealer or reseller in Kenya. Factory direct GPS trackers, a white label tracking platform and roaming M2M SIM cards.",
  path: "/gps-supplier",
  keywords: [
    "GPS supplier Kenya",
    "GPS tracker wholesale",
    "white label GPS platform",
    "GPS dealer Kenya",
    "start GPS tracking business",
  ],
});

export default function GpsSupplierPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([{ name: "GPS Supplier", path: "/gps-supplier" }]),
          {
            "@context": "https://schema.org",
            "@type": "Service",
            name: "GPS Supplier Program",
            serviceType:
              "GPS tracker wholesale, white label tracking platform and IoT SIM supply",
            provider: orgRef,
            areaServed: ["Kenya", "East Africa"],
            url: `${siteUrl}/gps-supplier`,
            description:
              "Factory direct GPS trackers, a white label tracking platform in 18 languages and roaming M2M SIM cards for dealers, resellers, monitoring centers and brand owners.",
          },
        ]}
      />
      <PageTopBar />
      <main id="main" tabIndex={-1}>
        <SupplierHero />
        <SupplierModels />
        <SupplierOneStop />
        <SupplierCustom />
        <SupplierProducts />
        <SupplierStart />
      </main>
      <SiteFooter />
      <BackToTop />
      <RevealObserver />
    </>
  );
}

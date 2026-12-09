import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, orgRef, pageMeta, siteUrl } from "@/lib/seo";
import { plans } from "@/lib/personal";

import { PageTopBar } from "@/components/page-top-bar";
import {
  PersonalHero,
  PersonalAdvantages,
  PersonalPlans,
  PersonalSteps,
  PersonalApp,
  PersonalSupport,
} from "@/components/personal/personal-sections";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
import { RevealObserver } from "@/components/reveal-observer";

export const metadata: Metadata = pageMeta({
  title: "Car GPS Tracker in Kenya from KSh 6,999",
  description:
    "Car GPS tracker in Kenya with free installation and a free app. Basic KSh 6,999, Standard KSh 8,999, Premium KSh 12,000. Remote engine cut-off, 24/7 support.",
  path: "/personal",
  keywords: [
    "car tracker Kenya",
    "GPS tracker price in Kenya",
    "car tracking Nairobi",
    "vehicle tracker for personal car",
    "Protrack GPS",
  ],
});

export default function PersonalPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([{ name: "Personal Tracking", path: "/personal" }]),
          {
            "@context": "https://schema.org",
            "@type": "Product",
            name: "Protrack GPS Car Tracker",
            description:
              "GPS tracker for personal vehicles in Kenya with free installation, live tracking, remote engine cut-off, geo-fence alerts and a free mobile app.",
            image: `${siteUrl}/images/protrack-app-tracking-v2.webp`,
            brand: { "@type": "Brand", name: "Protrack GPS" },
            category: "Vehicle GPS tracker",
            offers: {
              "@type": "AggregateOffer",
              priceCurrency: "KES",
              lowPrice: 6999,
              highPrice: 12000,
              offerCount: plans.length,
              availability: "https://schema.org/InStock",
              seller: orgRef,
              offers: plans.map((p) => ({
                "@type": "Offer",
                name: `${p.name} plan`,
                price: Number(p.price.replace(/,/g, "")),
                priceCurrency: "KES",
                availability: "https://schema.org/InStock",
                url: `${siteUrl}/personal#plans`,
              })),
            },
          },
        ]}
      />
      <PageTopBar />
      <main id="main" tabIndex={-1}>
        <PersonalHero />
        <PersonalAdvantages />
        <PersonalPlans />
        <PersonalSteps />
        <PersonalApp />
        <PersonalSupport />
      </main>
      <SiteFooter />
      <BackToTop />
      <RevealObserver />
    </>
  );
}

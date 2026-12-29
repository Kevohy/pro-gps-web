import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, orgRef, pageMeta, siteUrl } from "@/lib/seo";

import { PageTopBar } from "@/components/page-top-bar";
import {
  SimHero,
  SimWhy,
  SimApplications,
  SimBrand,
  SimFaq,
  SimCta,
} from "@/components/iot/iot-sections";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
import { RevealObserver } from "@/components/reveal-observer";
import { simFaqs } from "@/lib/iot-sim";

export const metadata: Metadata = pageMeta({
  title: "IoT SIM Card for GPS Trackers in Kenya",
  description:
    "IoT M2M SIM cards for GPS trackers in Kenya with automatic network roaming, 2G, 3G and 4G data plans, bulk orders and your own brand.",
  path: "/iot-sim-card",
  keywords: [
    "IoT SIM card Kenya",
    "M2M SIM card",
    "GPS tracker SIM card",
    "roaming data SIM",
    "Protrack SIM",
  ],
});

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: simFaqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function IotSimCardPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([{ name: "IoT SIM Card", path: "/iot-sim-card" }]),
          {
            "@context": "https://schema.org",
            "@type": "Service",
            name: "Protrack IoT SIM Card",
            serviceType: "IoT M2M data SIM cards for GPS trackers",
            provider: orgRef,
            areaServed: ["Kenya", "East Africa"],
            url: `${siteUrl}/iot-sim-card`,
          },
        ]}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }}
      />
      <PageTopBar />
      <main id="main" tabIndex={-1}>
        <SimHero />
        <SimWhy />
        <SimApplications />
        <SimBrand />
        <SimFaq />
        <SimCta />
      </main>
      <SiteFooter />
      <BackToTop />
      <RevealObserver />
    </>
  );
}

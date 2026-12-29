import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd, pageMeta } from "@/lib/seo";

import { Info } from "lucide-react";
import { PageTopBar } from "@/components/page-top-bar";
import { HelpCenter } from "@/components/help/help-center";
import { SiteFooter } from "@/components/site-footer";
import { BackToTop } from "@/components/back-to-top";
import { RevealObserver } from "@/components/reveal-observer";
import { faqs } from "@/lib/help-faqs";

export const metadata: Metadata = pageMeta({
  title: "Help Center: GPS Tracker Support and FAQs",
  description:
    "Protrack GPS Help Center: answers on tracker installation, app login, offline trackers and renewals. Renewals and account issues go to your supplier.",
  path: "/help",
  keywords: [
    "Protrack GPS support",
    "GPS tracker offline",
    "Protrack app login",
    "GPS tracker renewal Kenya",
  ],
});

// FAQ structured data so search engines can show answers directly
const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer.join(" ") },
  })),
};

export default function HelpPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <JsonLd
        data={breadcrumbJsonLd([{ name: "Help Center", path: "/help" }])}
      />
      <PageTopBar />
      {/* Short supplier notice, visible as soon as the page opens */}
      <div className="border-b border-brand/20 bg-brand-50">
        <a
          href="#supplier-notice"
          className="mx-auto flex max-w-7xl items-start gap-2.5 px-4 py-3 text-[15px] leading-snug text-ink min-[400px]:px-5 sm:items-center sm:justify-center sm:px-8 sm:text-base"
        >
          <Info
            className="mt-0.5 h-[18px] w-[18px] shrink-0 text-brand sm:mt-0"
            aria-hidden
          />
          <span>
            <strong className="font-semibold">
              Renewals, offline trackers or account issues?
            </strong>{" "}
            Contact your supplier, the dealer who installed your tracker.
          </span>
        </a>
      </div>
      <main id="main" tabIndex={-1}>
        <HelpCenter />
      </main>
      <SiteFooter />
      <BackToTop />
      <RevealObserver />
    </>
  );
}

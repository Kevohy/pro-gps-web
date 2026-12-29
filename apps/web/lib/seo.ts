import type { Metadata } from "next";
import { contact } from "@/lib/site";

export const siteUrl = "https://protrackgps.co.ke";
export const siteName = "Protrack GPS";

/** Pages listed in the sitemap, most important first. */
export const sitePages = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/personal", priority: 0.9, changeFrequency: "weekly" },
  { path: "/shop", priority: 0.9, changeFrequency: "weekly" },
  { path: "/gps-trackers", priority: 0.9, changeFrequency: "weekly" },
  { path: "/gps-supplier", priority: 0.8, changeFrequency: "monthly" },
  { path: "/iot-sim-card", priority: 0.7, changeFrequency: "monthly" },
  { path: "/help", priority: 0.6, changeFrequency: "monthly" },
] as const;

const shareImage = {
  url: "/opengraph-image.jpg",
  width: 1200,
  height: 630,
  alt: "Protrack GPS: GPS trackers and vehicle tracking in Kenya",
};

/** Metadata for an inner page: title, description, canonical URL and share preview. */
export function pageMeta({
  title,
  description,
  path,
  keywords = [],
}: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}): Metadata {
  return {
    title,
    description,
    keywords,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName,
      locale: "en_KE",
      url: path,
      title: `${title} | ${siteName}`,
      description,
      images: [shareImage],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${siteName}`,
      description,
      images: [shareImage.url],
    },
  };
}

const orgId = `${siteUrl}/#organization`;

/** Business details for Google, Bing and AI answer engines. Shown on every page. */
export const organizationJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "LocalBusiness",
      "@id": orgId,
      name: siteName,
      alternateName: ["Protrack", "Protrack GPS Kenya", "ProtrackGPS"],
      description:
        "Protrack GPS supplies GPS trackers, vehicle tracking, fleet management and IoT SIM cards in Kenya and East Africa, with a free mobile tracking app and 24/7 support.",
      url: siteUrl,
      logo: `${siteUrl}/logo.png`,
      image: `${siteUrl}/opengraph-image.jpg`,
      telephone: contact.phoneHref,
      email: contact.email,
      priceRange: "KSh 6,999 - KSh 12,000",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Nairobi",
        addressRegion: "Nairobi County",
        addressCountry: "KE",
      },
      areaServed: [
        { "@type": "Country", name: "Kenya" },
        { "@type": "Place", name: "East Africa" },
      ],
      contactPoint: {
        "@type": "ContactPoint",
        contactType: "customer support",
        telephone: contact.phoneHref,
        email: contact.email,
        areaServed: "KE",
        availableLanguage: ["English"],
      },
      knowsAbout: [
        "GPS tracking",
        "Vehicle tracking",
        "Fleet management",
        "Car tracker",
        "IoT SIM card",
        "Telematics",
      ],
    },
    {
      "@type": "WebSite",
      "@id": `${siteUrl}/#website`,
      name: siteName,
      url: siteUrl,
      inLanguage: "en-KE",
      publisher: { "@id": orgId },
    },
  ],
};

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: `${siteUrl}${it.path === "/" ? "" : it.path}`,
    })),
  };
}

export const orgRef = { "@id": orgId };

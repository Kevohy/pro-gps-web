import type { Metadata, Viewport } from "next";
import "@fontsource-variable/jost";
import "./globals.css";
import { JsonLd } from "@/components/json-ld";
import { ScrollToTop } from "@/components/scroll-to-top";
import { ShopChrome } from "@/components/shop/shop-chrome";
import { organizationJsonLd, siteName, siteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: siteName,
  title: {
    default: "Protrack GPS | GPS Trackers and Vehicle Tracking in Kenya",
    template: "%s | Protrack GPS",
  },
  description:
    "Car GPS trackers in Kenya from KSh 6,999 with free installation, a free tracking app and 24/7 support. Fleet tracking and IoT SIM cards from Protrack GPS.",
  keywords: [
    "Protrack GPS",
    "Protrack",
    "GPS tracker Kenya",
    "car tracker Kenya",
    "vehicle tracking Kenya",
    "car tracking Nairobi",
    "GPS tracker price in Kenya",
    "fleet management Kenya",
    "IoT SIM card Kenya",
    "GPS supplier Kenya",
  ],
  category: "technology",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName,
    locale: "en_KE",
    url: "/",
    title: "Protrack GPS | GPS Trackers and Vehicle Tracking in Kenya",
    description:
      "Car GPS trackers from KSh 6,999 with free installation, a free tracking app and 24/7 support across Kenya.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Protrack GPS | GPS Trackers and Vehicle Tracking in Kenya",
    description:
      "Car GPS trackers from KSh 6,999 with free installation and a free tracking app.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  // Paste the codes from Google Search Console and Bing Webmaster Tools into .env.local (see README).
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// Apply the saved choice before paint. Follow the device until the visitor chooses.
const themeScript = `(function(){
  var saved;
  try { saved = localStorage.getItem("theme"); } catch {}
  var dark = saved === "dark" || (saved !== "light" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  function syncChrome() {
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = document.documentElement.classList.contains("dark") ? "#091220" : "#ffffff";
  }
  syncChrome();
  window.addEventListener("themechange", syncChrome);
})();`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-KE" suppressHydrationWarning>
      <head>
        <meta name="theme-color" content="#ffffff" suppressHydrationWarning />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <JsonLd data={organizationJsonLd} />
        <ScrollToTop />
        {children}
        <ShopChrome />
      </body>
    </html>
  );
}

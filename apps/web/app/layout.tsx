import type { Metadata, Viewport } from "next";
import "@fontsource-variable/jost";
import "./globals.css";
import { JsonLd } from "@/components/json-ld";
import { ScrollToTop } from "@/components/scroll-to-top";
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
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
};

// Runs before the page is drawn, so saved dark mode never flashes white.
const themeScript = `try{if(localStorage.getItem("theme")==="dark")document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-KE" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <JsonLd data={organizationJsonLd} />
        <ScrollToTop />
        {children}
      </body>
    </html>
  );
}

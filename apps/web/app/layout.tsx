import type { Metadata, Viewport } from "next";
import "@fontsource-variable/jost";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://protrackgps.co.ke"),
  title: {
    default: "Protrack GPS | Professional GPS Tracking Solutions",
    template: "%s | Protrack GPS",
  },
  description:
    "Protrack GPS provides GPS trackers, fleet management, asset tracking and a cloud telematics platform, backed by 24/7 support. Based in Nairobi, Kenya.",
  keywords: [
    "GPS tracking Kenya",
    "fleet management",
    "vehicle tracker",
    "asset tracking",
    "telematics platform",
    "Protrack",
  ],
  openGraph: {
    type: "website",
    siteName: "Protrack GPS",
    title: "Protrack GPS | Professional GPS Tracking Solutions",
    description:
      "GPS trackers, fleet management and asset tracking with 24/7 support.",
    url: "https://protrackgps.co.ke",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

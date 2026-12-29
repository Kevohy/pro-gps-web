import type { Metadata } from "next";
import { ShopShell, ShopPageHead } from "@/components/shop/shop-shell";
import { BookingView } from "@/components/shop/booking-view";

export const metadata: Metadata = {
  title: "Book a GPS tracker installation",
  description: "Request a GPS tracker installation at your home, office or any location in Kenya.",
  robots: { index: false, follow: true },
};

export default function BookingPage() {
  return (
    <ShopShell>
      <ShopPageHead title="Book an installation" crumbs={[{ name: "Shop", href: "/shop" }, { name: "Book installation" }]} />
      <div className="mx-auto max-w-7xl px-4 py-6 min-[400px]:px-5 sm:px-8 sm:py-10">
        <BookingView />
      </div>
    </ShopShell>
  );
}

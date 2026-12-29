import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ordersEnabled } from "@/lib/orders/flag";
import { ShopShell, ShopPageHead } from "@/components/shop/shop-shell";
import { TrackBooking } from "@/components/orders/track-order";

export const metadata: Metadata = {
  title: "Track My Booking",
  description: "Check the progress of your Protrack GPS installation booking with your booking reference and email address.",
  robots: { index: false, follow: false },
};

export default function TrackBookingPage() {
  if (!ordersEnabled) notFound();
  return (
    <ShopShell>
      <ShopPageHead title="Track My Booking" crumbs={[{ name: "Track My Booking" }]}>
        <p className="mt-1 max-w-2xl text-copy">No account needed. Enter your booking reference and the email you used, and we&apos;ll email you a code to confirm it&apos;s you.</p>
      </ShopPageHead>
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 min-[400px]:px-5 sm:px-8 sm:pt-8">
        <TrackBooking />
      </div>
    </ShopShell>
  );
}

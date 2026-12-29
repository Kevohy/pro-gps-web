import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ordersEnabled } from "@/lib/orders/flag";
import { ShopShell, ShopPageHead } from "@/components/shop/shop-shell";
import { TrackOrder } from "@/components/orders/track-order";

export const metadata: Metadata = {
  title: "Track My Order",
  description: "Check the progress of your Protrack GPS order with your order reference and email address.",
  robots: { index: false, follow: false },
};

export default function TrackOrderPage() {
  if (!ordersEnabled) notFound();
  return (
    <ShopShell>
      <ShopPageHead title="Track My Order" crumbs={[{ name: "Track My Order" }]}>
        <p className="mt-1 max-w-2xl text-copy">No account needed. Enter your order reference and the email you used, and we&apos;ll email you a code to confirm it&apos;s you.</p>
      </ShopPageHead>
      <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 min-[400px]:px-5 sm:px-8 sm:pt-8">
        <TrackOrder />
      </div>
    </ShopShell>
  );
}

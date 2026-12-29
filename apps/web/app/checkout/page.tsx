import type { Metadata } from "next";
import { ShopShell, ShopPageHead } from "@/components/shop/shop-shell";
import { CheckoutView } from "@/components/shop/checkout-view";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <ShopShell>
      <ShopPageHead title="Checkout" crumbs={[{ name: "Shop", href: "/shop" }, { name: "Cart", href: "/cart" }, { name: "Checkout" }]} />
      <div className="mx-auto max-w-7xl px-4 py-6 min-[400px]:px-5 sm:px-8 sm:py-10">
        <CheckoutView />
      </div>
    </ShopShell>
  );
}

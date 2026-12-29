import type { Metadata } from "next";
import { ShopShell, ShopPageHead } from "@/components/shop/shop-shell";
import { CartPageView } from "@/components/shop/cart-page";

export const metadata: Metadata = {
  title: "Your cart",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <ShopShell>
      <ShopPageHead title="Your cart" crumbs={[{ name: "Shop", href: "/shop" }, { name: "Cart" }]} />
      <CartPageView />
    </ShopShell>
  );
}

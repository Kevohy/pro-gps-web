import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ordersEnabled } from "@/lib/orders/flag";
import { ShopShell } from "@/components/shop/shop-shell";
import { OrderConfirmation } from "@/components/orders/order-confirmation";

export const metadata: Metadata = {
  title: "Order confirmation",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ orderId: string }> };

export default async function OrderConfirmationPage({ params }: Props) {
  // Only when ordering is switched on. The order itself loads from the API with a private cookie.
  if (!ordersEnabled) notFound();
  const { orderId } = await params;
  return (
    <ShopShell>
      <OrderConfirmation reference={decodeURIComponent(orderId).toUpperCase()} />
    </ShopShell>
  );
}

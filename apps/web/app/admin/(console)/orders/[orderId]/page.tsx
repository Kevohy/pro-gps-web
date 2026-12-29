import { OrderDetail } from "@/components/admin/order-detail";

export const metadata = { title: "Order" };

type Props = { params: Promise<{ orderId: string }> };

export default async function AdminOrder({ params }: Props) {
  const { orderId } = await params;
  return <OrderDetail id={orderId} />;
}

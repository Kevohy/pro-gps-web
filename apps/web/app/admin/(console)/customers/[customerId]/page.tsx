import { CustomerProfile } from "@/components/admin/customers";

export const metadata = { title: "Customer" };

type Props = { params: Promise<{ customerId: string }> };

export default async function AdminCustomer({ params }: Props) {
  const { customerId } = await params;
  return <CustomerProfile id={customerId} />;
}

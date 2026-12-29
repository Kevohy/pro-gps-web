import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ordersEnabled } from "@/lib/orders/flag";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | Protrack Admin" },
  robots: { index: false, follow: false, nocache: true },
};

/*
 * The admin console. Every page and every piece of data requires a staff
 * session that the API checks on the server (see app/admin/(console)/layout.tsx
 * and apps/api/src/auth.ts). Hiding links or URLs is never relied on.
 */
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  if (!ordersEnabled) notFound();
  return children;
}

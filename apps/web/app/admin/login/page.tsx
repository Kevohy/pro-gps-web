import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminLogin } from "@/components/admin/login";
import { currentStaff } from "@/lib/admin/server";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentStaff()) redirect("/admin");
  return (
    <Suspense>
      <AdminLogin />
    </Suspense>
  );
}

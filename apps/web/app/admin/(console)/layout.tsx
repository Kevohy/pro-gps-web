import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/shell";
import { currentStaff } from "@/lib/admin/server";

export const dynamic = "force-dynamic";

/** Signed-out visitors never get the console: they are sent to sign in. Data requests are checked again by the API. */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  if (!(await currentStaff())) redirect("/admin/login");
  return (
    <Suspense>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

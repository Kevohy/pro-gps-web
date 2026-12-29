import { redirect } from "next/navigation";

/** The old demo "Messages" page moved to Communication. */
export default function Page() {
  redirect("/admin/communication?tab=history");
}

import { redirect } from "next/navigation";

/** Night and Day is switched in the top bar, so Settings opens on Venue. */
export default function AdminSettingsPage() {
  redirect("/admin/settings/venue");
}

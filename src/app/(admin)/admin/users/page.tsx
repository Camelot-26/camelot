import { redirect } from "next/navigation";

/** Everyone is in Guests (guests) or Staff and roles (team); this combined list repeated both. */
export default function AdminUsersPage() {
  redirect("/admin/guests");
}

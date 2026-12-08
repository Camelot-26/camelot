import { AdminMarketing } from "@/components/admin/admin-marketing";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function AdminOpeningListPage() {
  return (
    <AdminPermissionBoundary permission="marketing.view">
      <OpeningListContent />
    </AdminPermissionBoundary>
  );
}

async function OpeningListContent() {
  const entries = await getPrisma().openingListEntry.findMany({ orderBy: [{ createdAt: "desc" }] });
  return <AdminMarketing kind="opening" items={entries.map((entry) => ({ id: entry.id, name: entry.name, email: entry.email, phone: entry.phone, partySize: entry.partySize, status: entry.status, notes: entry.notes }))} />;
}

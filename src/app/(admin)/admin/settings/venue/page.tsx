import { AdminVenueInformation } from "@/components/admin/admin-settings-pages";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function VenueInformationPage() {
  return (
    <AdminPermissionBoundary permission="settings.view">
      <VenueInformationContent />
    </AdminPermissionBoundary>
  );
}

async function VenueInformationContent() {
  const venue = await getPrisma().venueInformation.findUnique({ where: { id: "default" } });
  return <AdminVenueInformation venue={{
    name: venue?.name ?? "Camelot",
    address: venue?.address ?? "",
    phone: venue?.phone ?? null,
    email: venue?.email ?? null,
    description: venue?.description ?? "",
    openingHours: venue?.openingHours ?? "",
    reviewUrl: venue?.reviewUrl ?? null,
  }} />;
}

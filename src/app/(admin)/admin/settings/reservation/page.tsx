import { AdminReservationSettings } from "@/components/admin/admin-settings-pages";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function ReservationSettingsPage() {
  return (
    <AdminPermissionBoundary permission="settings.view">
      <ReservationSettingsContent />
    </AdminPermissionBoundary>
  );
}

async function ReservationSettingsContent() {
  const settings = await getPrisma().reservationSettings.findUnique({ where: { id: "default" } });
  return <AdminReservationSettings settings={{
    reservationsEnabled: settings?.reservationsEnabled ?? true,
    bookingLeadTimeHours: settings?.bookingLeadTimeHours ?? 2,
    bookingWindowDays: settings?.bookingWindowDays ?? 90,
    maxPartySize: settings?.maxPartySize ?? 12,
    defaultDurationMinutes: settings?.defaultDurationMinutes ?? 120,
  }} />;
}

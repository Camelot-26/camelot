import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { ExternalBookingsList } from "@/components/admin/external-bookings-list";

export const instant = false;
type Params = Promise<Record<string, string | string[] | undefined>>;
export default function OtherProviderBookings({ searchParams }: { searchParams: Params }) {
  return <AdminPermissionBoundary permission="integrations.view"><ExternalBookingsList providerCode="OTHER" searchParams={searchParams}/></AdminPermissionBoundary>;
}

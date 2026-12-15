import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;
export default async function ExternalReservationDetail({ params }: { params: Promise<{ id: string }> }) {
  return <AdminPermissionBoundary permission="integrations.view"><DetailContent params={params}/></AdminPermissionBoundary>;
}
async function DetailContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = await getPrisma().externalReservation.findUnique({ where: { id }, include: { integrationCredential: { include: { provider: true } }, guests: true } });
  if (!item) notFound();
  return <section className="admin-integrations-page"><Link className="admin-integrations-back-link" href="/admin/integrations/bookings">← External bookings</Link><header className="admin-integrations-header"><div><p className="eyebrow">{item.integrationCredential.provider.name}</p><h1>Reservation {item.providerReservationId}</h1><p>{item.status} · Provider reference {item.providerReference ?? "—"}</p></div></header><section className="admin-integrations-panel admin-integrations-detail"><div className="admin-integrations-section-title"><div><h2>Reservation details</h2><p>Imported from {item.integrationCredential.name}.</p></div></div><dl className="admin-booking-details"><div><dt>Integration</dt><dd>{item.integrationCredential.name}</dd></div><div><dt>Date and time</dt><dd>{item.reservationAt.toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" })}</dd></div><div><dt>Party size</dt><dd>{item.partySize}</dd></div><div><dt>Guest</dt><dd>{item.guestName ?? "—"}</dd></div><div><dt>Email</dt><dd>{item.guestEmail ?? "—"}</dd></div><div><dt>Phone</dt><dd>{item.guestPhone ?? "—"}</dd></div><div><dt>Notes</dt><dd>{item.notes ?? "—"}</dd></div><div><dt>Last synced</dt><dd>{item.lastSyncedAt?.toLocaleString("en-GB") ?? "Not synced"}</dd></div></dl></section><p className="admin-integrations-footnote">Provider changes will be enabled when the authorized API supports the requested operation.</p></section>;
}

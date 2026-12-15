import Link from "next/link";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function IntegrationsPage() {
  return <AdminPermissionBoundary permission="integrations.view"><IntegrationsContent/></AdminPermissionBoundary>;
}

async function IntegrationsContent() {
  const [integrations, counts] = await Promise.all([
    getPrisma().integrationCredential.findMany({ include: { provider: true }, orderBy: { createdAt: "desc" } }),
    getPrisma().externalReservation.groupBy({ by: ["integrationCredentialId"], _count: { _all: true } }),
  ]);
  const countMap = new Map(counts.map((item) => [item.integrationCredentialId, item._count._all]));
  return <section className="admin-integrations-page"><header className="admin-integrations-header"><div><p className="eyebrow">Provider connections</p><h1>All Integrations</h1><p>Manage external provider connections separately from Camelot bookings.</p></div><Link className="button button-dark" href="/admin/integrations/settings">Integration Settings</Link></header>
    <section className="admin-integrations-panel"><div className="admin-integrations-section-title"><div><h2>Connected providers</h2><p>Provider connections configured for Camelot.</p></div><span>{integrations.length} {integrations.length === 1 ? "connection" : "connections"}</span></div><div className="admin-directory-table-wrap"><table className="admin-directory-table"><thead><tr><th>Integration</th><th>Provider</th><th>Venue</th><th>Connection</th><th>Enabled</th><th>External reservations</th></tr></thead><tbody>
      {integrations.map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.provider.name}</td><td>{item.venueId ?? item.venueGroupId ?? "—"}</td><td>{item.connectionStatus}</td><td>{item.enabled ? "Yes" : "No"}</td><td>{countMap.get(item.id) ?? 0}</td></tr>)}
      {!integrations.length && <tr><td colSpan={6}>No integrations configured.</td></tr>}
    </tbody></table></div></section>
  </section>;
}

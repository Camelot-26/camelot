import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { IntegrationSettings } from "@/components/admin/integration-settings";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function IntegrationSettingsPage() {
  return <AdminPermissionBoundary permission="integrations.view"><IntegrationSettingsContent/></AdminPermissionBoundary>;
}

async function IntegrationSettingsContent() {
  const [entries, providerRows] = await Promise.all([
    getPrisma().integrationCredential.findMany({
    select: { id: true, name: true, apiBaseUrl: true, venueGroupId: true, venueId: true, enabled: true, connectionStatus: true, provider: { select: { code: true } } },
    orderBy: { createdAt: "desc" },
    }),
    getPrisma().integrationProvider.findMany({ where: { enabled: true }, select: { id: true, code: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const integrations = entries.map(({ id, name, provider, apiBaseUrl, venueGroupId, venueId, enabled, connectionStatus }) => ({
    id, name, providerCode: provider.code, clientIdMasked: "Saved credentials", apiBaseUrl, venueGroupId, venueId, enabled, connectionStatus,
  }));
  return <IntegrationSettings integrations={integrations} providers={providerRows}/>;
}

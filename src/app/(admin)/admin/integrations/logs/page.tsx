import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getPrisma } from "@/lib/prisma";

export const instant = false;
export default function IntegrationLogsPage() {
  return <AdminPermissionBoundary permission="integrations.view"><IntegrationLogsContent/></AdminPermissionBoundary>;
}
async function IntegrationLogsContent() {
  const [logs, total] = await Promise.all([
    getPrisma().integrationSyncLog.findMany({ include: { credential: { include: { provider: true } } }, orderBy: { startedAt: "desc" }, take: 100 }),
    getPrisma().integrationSyncLog.count(),
  ]);
  return <section className="admin-integrations-page"><header className="admin-integrations-header"><div><p className="eyebrow">Operations</p><h1>Integration Logs</h1><p>Recent provider operations and safe diagnostic summaries. Guest details and credentials are excluded.</p></div></header><section className="admin-integrations-panel"><div className="admin-integrations-section-title"><div><h2>Recent activity</h2><p>Latest connection and provider operations.</p></div><span>{total} entries</span></div><div className="admin-directory-table-wrap"><table className="admin-directory-table"><thead><tr><th>Started</th><th>Integration</th><th>Operation</th><th>Status</th><th>Duration</th><th>Summary</th></tr></thead><tbody>{logs.map((log) => <tr key={log.id}><td>{log.startedAt.toLocaleString("en-GB")}</td><td>{log.credential.provider.name} · {log.credential.name}</td><td>{log.operation}</td><td>{log.status}</td><td>{log.durationMs == null ? "—" : `${log.durationMs} ms`}</td><td>{log.safeSummary ?? "—"}</td></tr>)}{!logs.length && <tr><td colSpan={6}>No integration activity recorded.</td></tr>}</tbody></table></div><p className="admin-integrations-footnote">Showing {logs.length} of {total} log entries.</p></section></section>;
}

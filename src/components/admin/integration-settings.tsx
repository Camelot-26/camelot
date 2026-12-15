"use client";

import { useState, useTransition } from "react";
import { createIntegrationProvider, saveIntegration, testIntegrationConnection } from "@/app/(admin)/admin/integrations/actions";

type Integration = { id: string; providerCode: string; name: string; clientIdMasked: string; apiBaseUrl: string; venueGroupId: string | null; venueId: string | null; enabled: boolean; connectionStatus: string };
type Provider = { id: string; code: string; name: string };

export function IntegrationSettings({ integrations, providers: initialProviders }: { integrations: Integration[]; providers: Provider[] }) {
  const [selected, setSelected] = useState<Integration | null>(null);
  const [providers, setProviders] = useState(initialProviders);
  const [addingProvider, setAddingProvider] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, startTransition] = useTransition();
  function submit(formData: FormData) {
    startTransition(async () => {
      const result = await saveIntegration(formData);
      setNotice(result.success ? "Integration saved." : (result.message ?? "The integration could not be saved."));
      if (result.success) setSelected(null);
    });
  }
  function test(id: string) {
    startTransition(async () => {
      const result = await testIntegrationConnection(id);
      setNotice(result.message ?? "Connection test failed.");
    });
  }
  function submitProvider(formData: FormData) {
    startTransition(async () => {
      const result = await createIntegrationProvider(formData);
      if (result.success) {
        setProviders((current) => [...current, result.provider].sort((a, b) => a.name.localeCompare(b.name)));
        setNotice(`${result.provider.name} provider added.`);
        setAddingProvider(false);
      } else {
        setNotice(result.message);
      }
    });
  }
  return <section className="admin-integrations-page">
    <header className="admin-integrations-header"><div><p className="eyebrow">Third-party providers</p><h1>Integration Settings</h1><p>Manage providers and configure their connections to Camelot.</p></div>
      <div className="admin-integrations-actions"><button className="button button-light" onClick={() => setAddingProvider(true)} type="button">Add provider</button><button className="button button-dark" onClick={() => setSelected({ id: "", providerCode: providers[0]?.code ?? "", name: "", clientIdMasked: "", apiBaseUrl: "", venueGroupId: null, venueId: null, enabled: false, connectionStatus: "UNKNOWN" })} type="button">Add integration</button></div></header>
    {notice && <p role="status" className="admin-form-notice">{notice}</p>}
    <section aria-label="Provider catalog" className="admin-integrations-provider-catalog"><div className="admin-integrations-section-title"><div><h2>Provider catalog</h2><p>Provider types available for connection setup.</p></div><span>{providers.length} {providers.length === 1 ? "provider" : "providers"}</span></div><div className="admin-integrations-provider-grid">{providers.map((provider) => <article key={provider.id}><span className="admin-integrations-provider-mark" aria-hidden="true">{provider.name.slice(0, 1).toUpperCase()}</span><div><strong>{provider.name}</strong><small>{provider.code}</small></div></article>)}</div></section>
    <section aria-label="Configured integrations" className="admin-integrations-panel"><div className="admin-integrations-section-title"><div><h2>Configured integrations</h2><p>Each connection can be configured for a venue or venue group.</p></div><span>{integrations.length} {integrations.length === 1 ? "connection" : "connections"}</span></div><div className="admin-directory-table-wrap"><table className="admin-directory-table"><thead><tr><th>Name</th><th>Provider</th><th>Venue</th><th>Status</th><th>Enabled</th><th>Actions</th></tr></thead><tbody>
      {integrations.map((item) => <tr key={item.id}><td><strong>{item.name}</strong></td><td>{providers.find((provider) => provider.code === item.providerCode)?.name ?? item.providerCode}</td><td>{item.venueId ?? item.venueGroupId ?? "—"}</td><td>{item.connectionStatus}</td><td>{item.enabled ? "Yes" : "No"}</td><td><button className="admin-directory-action" onClick={() => setSelected(item)} type="button">Edit</button> <button className="admin-directory-action" disabled={pending} onClick={() => test(item.id)} type="button">Test connection</button></td></tr>)}
      {!integrations.length && <tr><td colSpan={6}>No integrations configured. Add a connection to get started.</td></tr>}
    </tbody></table></div></section>
    {addingProvider && <div className="admin-modal-backdrop"><section aria-labelledby="provider-form-title" aria-modal="true" className="admin-modal" role="dialog"><div className="admin-modal-heading"><h2 id="provider-form-title">Add provider</h2><button aria-label="Close" className="admin-modal-close" onClick={() => setAddingProvider(false)} type="button">×</button></div><p className="admin-integrations-modal-copy">Add a provider type to the catalog. API operations become available only after its adapter is implemented.</p><form action={submitProvider} className="admin-user-edit-form"><label>Provider name<input autoFocus maxLength={100} name="name" placeholder="Example: Resy" required/></label><label>Provider code<input maxLength={40} name="code" placeholder="Example: RESY" required/><small>Uppercase letters, numbers and underscores.</small></label><footer><button className="button button-dark" disabled={pending} type="submit">{pending ? "Adding…" : "Add provider"}</button><button className="button button-light" onClick={() => setAddingProvider(false)} type="button">Cancel</button></footer></form></section></div>}
    {selected && <div className="admin-modal-backdrop"><section aria-labelledby="integration-form-title" aria-modal="true" className="admin-modal" role="dialog"><div className="admin-modal-heading"><h2 id="integration-form-title">{selected.id ? "Edit integration" : "Add integration"}</h2><button aria-label="Close" className="admin-modal-close" onClick={() => setSelected(null)} type="button">×</button></div>
      <form action={submit} className="admin-user-edit-form"><input name="id" type="hidden" value={selected.id}/>
        <label>Provider<select name="providerCode" value={selected.providerCode} onChange={(event) => setSelected({ ...selected, providerCode: event.target.value })} required>{providers.map((provider) => <option key={provider.id} value={provider.code}>{provider.name}</option>)}</select></label>
        <label>Integration name<input defaultValue={selected.name} maxLength={120} name="name" required/></label>
        <label>API Client ID<input autoComplete="off" defaultValue="" name="clientId" placeholder={selected.clientIdMasked || "Enter client ID"} required={!selected.id}/></label>
        <label>API Client Secret<input autoComplete="new-password" defaultValue="" name="clientSecret" placeholder={selected.id ? "Leave blank to keep saved secret" : "Enter client secret"} required={!selected.id} type="password"/></label>
        <label>API Base URL<input defaultValue={selected.apiBaseUrl} name="apiBaseUrl" required type="url"/></label>
        <label>Venue Group ID<input defaultValue={selected.venueGroupId ?? ""} name="venueGroupId"/></label>
        <label>Venue ID<input defaultValue={selected.venueId ?? ""} name="venueId"/></label>
        <label className="admin-checkbox-label"><input defaultChecked={selected.enabled} name="enabled" type="checkbox"/> Enable integration</label>
        <footer><button className="button button-dark" disabled={pending} type="submit">{pending ? "Saving…" : "Save integration"}</button><button className="button button-light" onClick={() => setSelected(null)} type="button">Cancel</button></footer>
      </form></section></div>}
  </section>;
}

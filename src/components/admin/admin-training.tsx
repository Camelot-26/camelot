"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { archiveSop, saveSop, signSop } from "@/app/(admin)/admin/training/actions";

export type SopRow = {
  id: string;
  title: string;
  category: string;
  roles: string[];
  summary: string | null;
  steps: string[];
  videoUrl: string | null;
  isPolicy: boolean;
  version: number;
  signedAt: string | null;
  requiredForMe: boolean;
};
export type TeamRow = {
  userId: string;
  name: string;
  email: string;
  role: string | null;
  required: number;
  signed: number;
  missing: string[];
};

type Tab = "mine" | "library" | "team";

export function AdminTraining({
  sops,
  myRole,
  canManage,
  team,
  roles,
}: {
  sops: SopRow[];
  myRole: string | null;
  canManage: boolean;
  team: TeamRow[];
  roles: string[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<Tab>("mine");
  const [open, setOpen] = useState<SopRow | null>(null);
  const [editing, setEditing] = useState<SopRow | "new" | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const mine = sops.filter((sop) => sop.requiredForMe);
  const toSign = mine.filter((sop) => !sop.signedAt);

  function run(action: () => Promise<{ success: boolean; message: string }>, after?: () => void) {
    setNotice("");
    setError("");
    startTransition(async () => {
      const result = await action();
      if (result.success) {
        setNotice(result.message);
        after?.();
        router.refresh();
      } else setError(result.message);
    });
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "mine", label: `My training${toSign.length ? ` (${toSign.length} to sign)` : ""}` },
    { key: "library", label: "All procedures and policies" },
    ...(canManage ? [{ key: "team" as Tab, label: "Team" }] : []),
  ];

  const list = (items: SopRow[]) => (
    <ul className="training-list">
      {items.map((sop) => (
        <li key={sop.id}>
          <button className="training-open" onClick={() => setOpen(sop)} type="button">
            <strong>{sop.title}</strong>
            <small>{sop.isPolicy ? "Policy" : sop.category} · {sop.roles.join(", ")} · version {sop.version}</small>
          </button>
          <span className={`training-status${sop.signedAt ? " is-signed" : sop.requiredForMe ? " is-due" : ""}`}>
            {sop.signedAt ? `Signed ${sop.signedAt}` : sop.requiredForMe ? "To sign" : "Not required for your role"}
          </span>
        </li>
      ))}
      {!items.length && <li className="training-empty">Nothing here.</li>}
    </ul>
  );

  return (
    <section className="admin-events-page admin-training-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Operations</p>
          <h1>Training and policies</h1>
          <p>{myRole ? `Your role: ${myRole}. Read and sign everything for your role before your first shift.` : "Procedures and policies for every role."}</p>
        </div>
        {canManage && <button className="button button-dark" onClick={() => setEditing("new")} type="button">New procedure or policy ＋</button>}
      </header>

      {notice && <p aria-live="polite" className="admin-event-notice">{notice}<button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button></p>}
      {error && <p className="admin-event-error" role="alert">{error}</p>}

      <div className="tasks-tabs" role="tablist">
        {tabs.map((item) => (
          <button aria-selected={tab === item.key} className={tab === item.key ? "active" : ""} key={item.key} onClick={() => setTab(item.key)} role="tab" type="button">{item.label}</button>
        ))}
      </div>

      {tab === "mine" && (myRole ? list(mine) : <p className="training-empty">No staff role on your account. Roles are set in Users → Roles &amp; permissions.</p>)}
      {tab === "library" && list(sops)}
      {tab === "team" && canManage && (
        <table className="admin-tonight-table training-team">
          <thead><tr><th>Person</th><th>Role (from Roles &amp; permissions)</th><th>Training</th><th>Still to sign</th></tr></thead>
          <tbody>
            {team.map((person) => (
              <tr key={person.userId}>
                <td><strong>{person.name}</strong><br /><small>{person.email}</small></td>
                <td>{person.role ?? "Owner / no staff role"}</td>
                <td>{person.role ? `${person.signed} of ${person.required}` : "—"}</td>
                <td>{person.missing.length ? person.missing.join(", ") : person.role ? "Complete" : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {open && (
        <div className="admin-event-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(null); }}>
          <section aria-labelledby="sop-title" aria-modal="true" className="admin-event-modal training-modal" role="dialog">
            <p className="eyebrow">{open.isPolicy ? "Policy" : open.category} · version {open.version}</p>
            <h2 id="sop-title">{open.title}</h2>
            {open.summary && <p className="training-summary">{open.summary}</p>}
            <ol>{open.steps.map((step, index) => <li key={index}>{step}</li>)}</ol>
            {open.videoUrl && <p><a href={open.videoUrl} target="_blank" rel="noreferrer">Watch the video</a></p>}
            <div className="admin-event-modal-actions">
              <button className="button button-outline" onClick={() => setOpen(null)} type="button">Close</button>
              {canManage && <button className="button button-outline" onClick={() => { setEditing(open); setOpen(null); }} type="button">Edit</button>}
              {!open.signedAt && (
                <button className="button button-dark" disabled={pending} onClick={() => run(() => signSop({ id: open.id }), () => setOpen(null))} type="button">
                  I have read this and will follow it
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {editing && (
        <div className="admin-event-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
          <section aria-labelledby="sop-edit-title" aria-modal="true" className="admin-event-modal training-modal training-editor" role="dialog">
            <header className="training-modal-header">
              <div>
                <p className="eyebrow">{editing === "new" ? "Create document" : `Version ${editing.version}`}</p>
                <h2 id="sop-edit-title">{editing === "new" ? "New procedure or policy" : "Edit procedure or policy"}</h2>
              </div>
              <button aria-label="Close form" className="training-modal-close" onClick={() => setEditing(null)} type="button">×</button>
            </header>
            <form className="training-form" onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              run(() => saveSop({
                id: editing === "new" ? "" : editing.id,
                title: form.get("title"),
                category: form.get("category"),
                summary: form.get("summary"),
                steps: form.get("steps"),
                videoUrl: form.get("videoUrl"),
                isPolicy: form.get("isPolicy") === "on",
                roles: form.getAll("roles"),
              }), () => setEditing(null));
            }}>
              <div className="training-form-grid">
                <label>
                  <span>Title</span>
                  <input name="title" required maxLength={160} placeholder="e.g. Opening the bar" defaultValue={editing === "new" ? "" : editing.title} />
                </label>
                <label>
                  <span>Category</span>
                  <input name="category" maxLength={60} placeholder="Procedure" defaultValue={editing === "new" ? "Procedure" : editing.category} />
                </label>
                <label className="training-form-full">
                  <span>Summary <small>Optional</small></span>
                  <input name="summary" maxLength={1000} placeholder="A short overview of what staff need to know" defaultValue={editing === "new" ? "" : editing.summary ?? ""} />
                </label>
                <label className="training-form-full">
                  <span>Steps <small>One step per line</small></span>
                  <textarea name="steps" rows={8} required placeholder={"1. Gather the required equipment\n2. Complete the opening check\n3. Record any issues"} defaultValue={editing === "new" ? "" : editing.steps.join("\n")} />
                </label>
                <label className="training-form-full">
                  <span>Video link <small>Optional</small></span>
                  <input name="videoUrl" type="url" placeholder="https://" defaultValue={editing === "new" ? "" : editing.videoUrl ?? ""} />
                </label>
              </div>
              <fieldset className="training-roles">
                <legend>Required for</legend>
                <p>Choose the roles that must read and sign this document.</p>
                <div className="training-role-options">
                  {roles.map((role) => (
                    <label className="training-role-option" key={role}>
                      <input name="roles" type="checkbox" value={role} defaultChecked={editing !== "new" && editing.roles.includes(role)} />
                      <span>{role}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="training-policy-toggle">
                <input name="isPolicy" type="checkbox" defaultChecked={editing !== "new" && editing.isPolicy} />
                <span><strong>This is a policy</strong><small>Policies are grouped separately in the staff library.</small></span>
              </label>
              <p className="training-note">Changing the title, summary or steps creates a new version that everyone must sign again.</p>
              <div className="admin-event-modal-actions">
                {editing !== "new" && (
                  <button className="tasks-cancel" disabled={pending} onClick={() => { if (window.confirm("Archive this document? Staff will no longer see it.")) run(() => archiveSop({ id: editing.id }), () => setEditing(null)); }} type="button">Archive</button>
                )}
                <button className="button button-outline" onClick={() => setEditing(null)} type="button">Cancel</button>
                <button className="button button-dark" disabled={pending} type="submit">Save</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

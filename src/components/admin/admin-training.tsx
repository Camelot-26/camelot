"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { archiveSop, saveSop, setStaffRole, signSop } from "@/app/(admin)/admin/training/actions";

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

      {tab === "mine" && (myRole ? list(mine) : <p className="training-empty">No role assigned yet. A manager assigns your role in Training → Team.</p>)}
      {tab === "library" && list(sops)}
      {tab === "team" && canManage && (
        <table className="admin-tonight-table training-team">
          <thead><tr><th>Person</th><th>Role</th><th>Training</th><th>Still to sign</th></tr></thead>
          <tbody>
            {team.map((person) => (
              <tr key={person.userId}>
                <td><strong>{person.name}</strong><br /><small>{person.email}</small></td>
                <td>
                  <select
                    aria-label={`Role for ${person.name}`}
                    defaultValue={person.role ?? ""}
                    disabled={pending}
                    onChange={(event) => run(() => setStaffRole({ userId: person.userId, role: event.currentTarget.value }))}
                  >
                    <option value="">No role (owner/office)</option>
                    {roles.map((role) => <option key={role}>{role}</option>)}
                  </select>
                </td>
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
          <section aria-labelledby="sop-edit-title" aria-modal="true" className="admin-event-modal training-modal" role="dialog">
            <h2 id="sop-edit-title">{editing === "new" ? "New procedure or policy" : `Edit: ${editing.title}`}</h2>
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
              <label>Title<input name="title" required maxLength={160} defaultValue={editing === "new" ? "" : editing.title} /></label>
              <label>Category<input name="category" maxLength={60} defaultValue={editing === "new" ? "Procedure" : editing.category} /></label>
              <label>Summary (one or two sentences)<input name="summary" maxLength={1000} defaultValue={editing === "new" ? "" : editing.summary ?? ""} /></label>
              <label>Steps (one per line)<textarea name="steps" rows={8} required defaultValue={editing === "new" ? "" : editing.steps.join("\n")} /></label>
              <label>Video link (optional)<input name="videoUrl" type="url" placeholder="https://" defaultValue={editing === "new" ? "" : editing.videoUrl ?? ""} /></label>
              <fieldset className="training-roles">
                <legend>Required for</legend>
                {roles.map((role) => (
                  <label className="tasks-check" key={role}>
                    <input name="roles" type="checkbox" value={role} defaultChecked={editing !== "new" && editing.roles.includes(role)} /> {role}
                  </label>
                ))}
              </fieldset>
              <label className="tasks-check"><input name="isPolicy" type="checkbox" defaultChecked={editing !== "new" && editing.isPolicy} /> This is a policy</label>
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

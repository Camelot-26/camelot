"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  deleteAnnouncement,
  deleteOpeningEntry,
  deleteSubscriber,
  saveAnnouncement,
  saveOpeningEntry,
  saveSubscriber,
} from "@/app/(admin)/admin/marketing/actions";

type OpeningEntry = { id: string; name: string; email: string; phone: string | null; partySize: number; status: string; notes: string | null };
type Subscriber = { id: string; name: string; email: string; phone: string | null; source: string; isSubscribed: boolean };
type Announcement = { id: string; title: string; content: string; isPublished: boolean; publishedAt: string | null };
type Props =
  | { kind: "opening"; items: OpeningEntry[] }
  | { kind: "subscribers"; items: Subscriber[] }
  | { kind: "announcements"; items: Announcement[] };

export function AdminMarketing(props: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState<OpeningEntry | Subscriber | Announcement | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!editing) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditing(null);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [editing]);

  const config = props.kind === "opening"
    ? { eyebrow: "Marketing / Opening List", title: "Opening list", description: "Manage people interested in joining the opening.", action: "Add entry" }
    : props.kind === "subscribers"
      ? { eyebrow: "Marketing / Subscribers", title: "Subscribers", description: "Manage Camelot subscribers and mailing preferences.", action: "Add subscriber" }
      : { eyebrow: "Marketing / Announcements", title: "Announcements", description: "Create and publish updates for customers.", action: "Add announcement" };

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      let result;
      if (props.kind === "opening") {
        result = await saveOpeningEntry({
          ...(editing !== "new" && editing ? { id: editing.id } : {}),
          name: String(form.get("name") ?? ""),
          email: String(form.get("email") ?? ""),
          phone: String(form.get("phone") ?? ""),
          partySize: Number(form.get("partySize")),
          status: String(form.get("status") ?? "WAITING"),
          notes: String(form.get("notes") ?? ""),
        });
      } else if (props.kind === "subscribers") {
        result = await saveSubscriber({
          ...(editing !== "new" && editing ? { id: editing.id } : {}),
          name: String(form.get("name") ?? ""),
          email: String(form.get("email") ?? ""),
          phone: String(form.get("phone") ?? ""),
          source: String(form.get("source") ?? "admin"),
          isSubscribed: form.get("isSubscribed") === "on",
        });
      } else {
        result = await saveAnnouncement({
          ...(editing !== "new" && editing ? { id: editing.id } : {}),
          title: String(form.get("title") ?? ""),
          content: String(form.get("content") ?? ""),
          isPublished: form.get("isPublished") === "on",
        });
      }
      if (!result.success) {
        setError(result.message);
        return;
      }
      setEditing(null);
      setNotice("Changes saved.");
      router.refresh();
    } catch (actionError) {
      console.error("Could not save marketing information.", actionError);
      setError("The record could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string, label: string) {
    if (!window.confirm(`Delete "${label}"?`)) return;
    setBusy(true);
    setError("");
    try {
      const result = props.kind === "opening"
        ? await deleteOpeningEntry({ id })
        : props.kind === "subscribers"
          ? await deleteSubscriber({ id })
          : await deleteAnnouncement({ id });
      if (!result.success) {
        setError(result.message);
        return;
      }
      setNotice("Record deleted.");
      router.refresh();
    } catch (actionError) {
      console.error("Could not delete marketing information.", actionError);
      setError("The record could not be deleted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-events-page admin-menu-page">
      <header className="admin-events-header">
        <div><p className="eyebrow">{config.eyebrow}</p><h1>{config.title}</h1><p>{config.description}</p></div>
        <button className="button button-dark" onClick={() => { setError(""); setEditing("new"); }} type="button">{config.action} <span aria-hidden="true">＋</span></button>
      </header>
      {notice && <p aria-live="polite" className="admin-event-notice">{notice}<button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button></p>}
      {error && <p className="admin-event-error" role="alert">{error}</p>}
      <section className="admin-bookings-panel">
        <div className="admin-event-category-table-wrap">
          <table className="admin-event-category-table admin-menu-category-table">
            <thead>
              <tr>
                {props.kind === "opening" ? <><th>Name</th><th>Contact</th><th>Party</th><th>Status</th></> :
                  props.kind === "subscribers" ? <><th>Name</th><th>Email</th><th>Source</th><th>Status</th></> :
                  <><th>Title</th><th>Content</th><th>Status</th><th>Published</th></>}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {props.items.map((item) => (
                <tr key={item.id}>
                  {props.kind === "opening" && (() => {
                    const opening = item as OpeningEntry;
                    return <><td><strong>{opening.name}</strong></td><td>{opening.email}</td><td>{opening.partySize}</td><td>{opening.status}</td></>;
                  })()}
                  {props.kind === "subscribers" && (() => {
                    const subscriber = item as Subscriber;
                    return <><td><strong>{subscriber.name}</strong></td><td>{subscriber.email}</td><td>{subscriber.source}</td><td>{subscriber.isSubscribed ? "Subscribed" : "Unsubscribed"}</td></>;
                  })()}
                  {props.kind === "announcements" && (() => {
                    const announcement = item as Announcement;
                    return <><td><strong>{announcement.title}</strong></td><td>{announcement.content.slice(0, 90)}{announcement.content.length > 90 ? "…" : ""}</td><td>{announcement.isPublished ? "Published" : "Draft"}</td><td>{announcement.publishedAt ? new Date(announcement.publishedAt).toLocaleDateString() : "—"}</td></>;
                  })()}
                  <td><div className="admin-event-row-actions"><button onClick={() => { setError(""); setEditing(item); }} type="button">Edit</button><button disabled={busy} onClick={() => void remove(item.id, "name" in item ? item.name : item.title)} type="button">Delete</button></div></td>
                </tr>
              ))}
              {!props.items.length && <tr><td className="admin-event-empty" colSpan={5}>No records yet. Add one to get started.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <div className="admin-event-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
          <section aria-labelledby="marketing-form-title" aria-modal="true" className="admin-event-modal admin-marketing-modal" role="dialog">
            <header><div><p className="eyebrow">{config.title}</p><h2 id="marketing-form-title">{editing === "new" ? "Add record" : "Edit record"}</h2></div><button aria-label="Close" onClick={() => setEditing(null)} type="button">×</button></header>
            <form className="admin-event-category-form admin-marketing-form" onSubmit={submit}>
              {props.kind === "opening" && <>
                <label>Name<input name="name" defaultValue={editing === "new" ? "" : (editing as OpeningEntry).name} required maxLength={120} /></label>
                <label>Email<input name="email" type="email" defaultValue={editing === "new" ? "" : (editing as OpeningEntry).email} required maxLength={180} /></label>
                <label>Phone<input name="phone" defaultValue={editing === "new" ? "" : (editing as OpeningEntry).phone ?? ""} maxLength={40} /></label>
                <label>Party size<input name="partySize" type="number" min="1" max="100" defaultValue={editing === "new" ? 1 : (editing as OpeningEntry).partySize} required /></label>
                <label>Status<select name="status" defaultValue={editing === "new" ? "WAITING" : (editing as OpeningEntry).status}><option value="WAITING">Waiting</option><option value="CONFIRMED">Confirmed</option><option value="CONTACTED">Contacted</option><option value="CANCELLED">Cancelled</option></select></label>
                <label>Notes<textarea name="notes" defaultValue={editing === "new" ? "" : (editing as OpeningEntry).notes ?? ""} maxLength={2000} /></label>
              </>}
              {props.kind === "subscribers" && <>
                <label>Name<input name="name" defaultValue={editing === "new" ? "" : (editing as Subscriber).name} required maxLength={120} /></label>
                <label>Email<input name="email" type="email" defaultValue={editing === "new" ? "" : (editing as Subscriber).email} required maxLength={180} /></label>
                <label>Phone<input name="phone" defaultValue={editing === "new" ? "" : (editing as Subscriber).phone ?? ""} maxLength={40} /></label>
                <label>Source<input name="source" defaultValue={editing === "new" ? "admin" : (editing as Subscriber).source} maxLength={80} /></label>
                <label><input name="isSubscribed" type="checkbox" defaultChecked={editing === "new" || (editing as Subscriber).isSubscribed} /> Subscribed</label>
              </>}
              {props.kind === "announcements" && <>
                <label>Title<input name="title" defaultValue={editing === "new" ? "" : (editing as Announcement).title} required maxLength={160} /></label>
                <label>Content<textarea name="content" defaultValue={editing === "new" ? "" : (editing as Announcement).content} required maxLength={10000} /></label>
                <label><input name="isPublished" type="checkbox" defaultChecked={editing !== "new" && (editing as Announcement).isPublished} /> Published</label>
              </>}
              <div className="admin-event-modal-actions"><button className="button button-outline" onClick={() => setEditing(null)} type="button">Cancel</button><button className="button button-dark" disabled={busy} type="submit">{busy ? "Saving…" : "Save"}</button></div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

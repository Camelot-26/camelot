"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveShow, setSeatRequestStatus } from "@/app/(admin)/admin/shows/actions";
import { SHOW_CATEGORIES, SHOW_IMAGES, type SaleState } from "@/lib/shows";

type RequestRow = { id: string; name: string; phone: string; visits: number; partySize: number; isMember: boolean; status: string; notes: string | null };
export type ShowRow = {
  id: string; title: string; category: string; description: string; when: string;
  startsAt: string; presaleAt: string; onSaleAt: string; priceNote: string | null; image: string | null;
  capacity: number | null; status: string; seatsTaken: number; sale: SaleState | null; requests: RequestRow[];
};

const saleLabel: Record<SaleState, string> = {
  "not-yet": "Not on sale yet",
  members: "Member presale",
  open: "Open to everyone",
  full: "Full",
  past: "Started",
};

export function AdminShows({ shows }: { shows: ShowRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<ShowRow | "new" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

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

  const value = (key: keyof ShowRow) => (editing && editing !== "new" ? (editing[key] as string | number | null) ?? "" : "");

  return (
    <section className="admin-events-page admin-tasks-page admin-shows-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Programming</p>
          <h1>What&apos;s On</h1>
          <p>Shows on the public calendar. Members can request seats from the presale time; everyone else from the public on-sale time.</p>
        </div>
        <button className="button button-dark" onClick={() => { setEditing("new"); setError(""); }} type="button">New show ＋</button>
      </header>

      {notice && <p aria-live="polite" className="admin-event-notice">{notice}<button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button></p>}
      {error && !editing && <p className="admin-event-error" role="alert">{error}</p>}

      <ul className="tasks-list">
        {shows.map((show) => (
          <li className="shows-item" key={show.id}>
            <div className="shows-head">
              <div>
                <strong>{show.title}</strong>
                <small>{show.when} · {show.category}{show.priceNote ? ` · ${show.priceNote}` : ""}</small>
                <small>
                  {show.status === "PUBLISHED" ? (show.sale ? saleLabel[show.sale] : "") : show.status === "DRAFT" ? "Draft, not on the website" : "Cancelled"}
                  {" · "}{show.seatsTaken}{show.capacity ? ` of ${show.capacity}` : ""} seats requested
                </small>
              </div>
              <div className="tasks-actions">
                <button className="button button-outline" onClick={() => setOpenId(openId === show.id ? null : show.id)} type="button">Requests ({show.requests.length})</button>
                <button className="button button-dark" onClick={() => { setEditing(show); setError(""); }} type="button">Edit</button>
              </div>
            </div>
            {openId === show.id && (
              <table className="admin-tonight-table">
                <thead><tr><th>Guest</th><th>Party</th><th>Member</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {show.requests.map((request) => (
                    <tr key={request.id}>
                      <td><strong>{request.name}</strong><br /><small>{request.phone} · {request.visits} {request.visits === 1 ? "visit" : "visits"}{request.notes ? ` · ${request.notes}` : ""}</small></td>
                      <td>{request.partySize}</td>
                      <td>{request.isMember ? "Yes" : "No"}</td>
                      <td>{request.status.toLowerCase()}</td>
                      <td className="shows-request-actions">
                        {request.status !== "CONFIRMED" && <button disabled={pending} onClick={() => run(() => setSeatRequestStatus({ id: request.id, status: "CONFIRMED" }))} type="button">Confirm</button>}
                        {request.status !== "DECLINED" && <button disabled={pending} onClick={() => run(() => setSeatRequestStatus({ id: request.id, status: "DECLINED" }))} type="button">Decline</button>}
                      </td>
                    </tr>
                  ))}
                  {!show.requests.length && <tr><td colSpan={5} className="admin-tonight-empty">No requests yet.</td></tr>}
                </tbody>
              </table>
            )}
          </li>
        ))}
        {!shows.length && <li className="tasks-empty">No shows yet. Add the first one.</li>}
      </ul>

      {editing && (
        <div className="admin-event-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
          <section aria-labelledby="show-title" aria-modal="true" className="admin-event-modal training-modal show-editor" role="dialog">
            <header className="training-modal-header show-editor-header">
              <div>
                <p className="eyebrow">{editing === "new" ? "Add to calendar" : "Show details"}</p>
                <h2 id="show-title">{editing === "new" ? "New show" : "Edit show"}</h2>
              </div>
              <button aria-label="Close form" className="training-modal-close" onClick={() => setEditing(null)} type="button">×</button>
            </header>
            {error && <p className="admin-event-error show-editor-error" role="alert">{error}</p>}
            <form className="training-form show-form" onSubmit={(event) => {
              event.preventDefault();
              const data = Object.fromEntries(new FormData(event.currentTarget));
              run(() => saveShow({ ...data, id: editing === "new" ? "" : editing.id }), () => setEditing(null));
            }}>
              <section className="show-form-section">
                <h3>Show information</h3>
                <div className="show-form-grid">
                  <label className="show-form-full">
                    <span>Title</span>
                    <input name="title" required maxLength={140} placeholder="e.g. Friday night live music" defaultValue={value("title")} />
                  </label>
                  <label>
                    <span>Category</span>
                    <select name="category" defaultValue={value("category") || SHOW_CATEGORIES[0]}>{SHOW_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
                  </label>
                  <label>
                    <span>Starts</span>
                    <input name="startsAt" type="datetime-local" required defaultValue={value("startsAt")} />
                  </label>
                  <label>
                    <span>Price <small>Optional</small></span>
                    <input name="priceNote" maxLength={80} placeholder="$20 cover, or Free" defaultValue={value("priceNote")} />
                  </label>
                  <label className="show-form-full">
                    <span>Description</span>
                    <textarea name="description" rows={4} required maxLength={3000} placeholder="Tell guests what to expect..." defaultValue={value("description")} />
                  </label>
                </div>
              </section>

              <section className="show-form-section">
                <h3>Seat requests</h3>
                <div className="show-form-grid show-form-grid-three">
                  <label>
                    <span>Member presale <small>Optional</small></span>
                    <input name="presaleAt" type="datetime-local" defaultValue={value("presaleAt")} />
                  </label>
                  <label>
                    <span>Public sale <small>Optional</small></span>
                    <input name="onSaleAt" type="datetime-local" defaultValue={value("onSaleAt")} />
                  </label>
                  <label>
                    <span>Seats available <small>Optional</small></span>
                    <input name="capacity" type="number" min="1" inputMode="numeric" placeholder="Unlimited" defaultValue={value("capacity")} />
                  </label>
                </div>
                <p className="training-note">Leave both sale times empty to open requests to everyone immediately.</p>
              </section>

              <section className="show-form-section">
                <h3>Publishing</h3>
                <div className="show-form-grid show-form-grid-three">
                  <label>
                    <span>Image</span>
                    <select name="image" defaultValue={value("image") || SHOW_IMAGES[0].path}>{SHOW_IMAGES.map((item) => <option key={item.path} value={item.path}>{item.label}</option>)}</select>
                  </label>
                  <label>
                    <span>Status</span>
                    <select name="status" defaultValue={value("status") || "DRAFT"}><option value="DRAFT">Draft</option><option value="PUBLISHED">Published</option><option value="CANCELLED">Cancelled</option></select>
                  </label>
                  {editing === "new" && <label>
                    <span>Repeat weekly</span>
                    <select name="repeatWeeks" defaultValue="1">{[1, 2, 4, 8, 12].map((weeks) => <option key={weeks} value={weeks}>{weeks === 1 ? "No, one date" : `${weeks} weeks`}</option>)}</select>
                  </label>}
                </div>
              </section>
              <div className="admin-event-modal-actions">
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

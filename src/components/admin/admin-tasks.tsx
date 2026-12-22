"use client";

import Link from "next/link";
import { useMemo, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  addTask,
  cancelTask,
  completeTask,
  deleteChecklistItem,
  saveChecklist,
  saveChecklistItem,
} from "@/app/(admin)/admin/tasks/actions";
import { compressPhoto } from "@/lib/compress-photo";

export type TaskRow = {
  id: string;
  title: string;
  details: string | null;
  kind: string;
  role: string;
  due: string;
  overdue: boolean;
  requiresPhoto: boolean;
  link: string | null;
  status: string;
  completedBy: string | null;
  completedAt: string | null;
  note: string | null;
  photoId: string | null;
};
export type ChecklistRow = {
  id: string;
  name: string;
  role: string;
  dueTime: string;
  isActive: boolean;
  items: { id: string; label: string; requiresPhoto: boolean }[];
};


type Tab = "today" | "done" | "checklists";

export function AdminTasks({
  open,
  done,
  checklists,
  roles,
  todayIso,
  canManage = true,
}: {
  canManage?: boolean;
  open: TaskRow[];
  done: TaskRow[];
  checklists: ChecklistRow[];
  roles: string[];
  todayIso: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<Tab>("today");
  const [role, setRole] = useState("All");
  const [addingTask, setAddingTask] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [completing, setCompleting] = useState<TaskRow | null>(null);
  const [photo, setPhoto] = useState<string>("");

  const visible = useMemo(() => open.filter((task) => role === "All" || task.role === role), [open, role]);
  const overdueCount = open.filter((task) => task.overdue).length;

  function run(action: () => Promise<{ success: boolean; message: string }>, after?: () => void) {
    setNotice("");
    setError("");
    startTransition(async () => {
      const result = await action();
      if (result.success) {
        setNotice(result.message);
        after?.();
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  function onComplete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!completing) return;
    const note = String(new FormData(event.currentTarget).get("note") ?? "");
    run(() => completeTask({ id: completing.id, note, photo }), () => {
      setCompleting(null);
      setPhoto("");
      window.dispatchEvent(new CustomEvent("cm-burst"));
    });
  }

  return (
    <section className="admin-events-page admin-tasks-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Operations</p>
          <h1>Tasks and checklists</h1>
          <p>Today&apos;s work for every role. The system adds enquiry replies, follow-ups, first-time tables and daily checklists by itself.</p>
        </div>
        {canManage && <button
          className="button button-dark"
          onClick={() => setAddingTask(true)}
          type="button"
        >
          Add task <span aria-hidden="true">＋</span>
        </button>}
      </header>

      {notice && <p aria-live="polite" className="admin-event-notice">{notice}<button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button></p>}
      {error && <p className="admin-event-error" role="alert">{error}</p>}

      <div className="tasks-summary">
        <article className={overdueCount ? "is-alert" : ""}><span>Overdue</span><strong>{overdueCount}</strong></article>
        <article><span>Open today</span><strong>{open.length}</strong></article>
        <article><span>Done today</span><strong>{done.filter((task) => task.status === "DONE").length}</strong></article>
      </div>

      <div className="tasks-tabs" role="tablist">
        {((canManage ? ["today", "done", "checklists"] : ["today", "done"]) as Tab[]).map((value) => (
          <button aria-selected={tab === value} className={tab === value ? "active" : ""} key={value} onClick={() => setTab(value)} role="tab" type="button">
            {value === "today" ? "To do" : value === "done" ? "Done today" : "Checklists"}
          </button>
        ))}
      </div>

      {tab === "today" && (
        <>
          <div className="tasks-roles" role="radiogroup" aria-label="Role">
            {["All", ...roles].map((value) => (
              <button aria-checked={role === value} className={role === value ? "active" : ""} key={value} onClick={() => setRole(value)} role="radio" type="button">
                {value}
              </button>
            ))}
          </div>
          <ul className="tasks-list">
            {visible.map((task) => (
              <li className={task.overdue ? "is-overdue" : ""} key={task.id}>
                <div>
                  <strong>{task.title}</strong>
                  {task.details && <p>{task.details}</p>}
                  <small>
                    {task.role} · due {task.due}
                    {task.overdue && <b> · overdue</b>}
                    {task.requiresPhoto && " · photo required"}
                    {task.link && <> · <Link href={task.link}>Open</Link></>}
                  </small>
                </div>
                <div className="tasks-actions">
                  <button className="button button-dark" disabled={pending} onClick={() => { setCompleting(task); setPhoto(""); setError(""); }} type="button">Done</button>
                  {canManage && <button
                    className="tasks-cancel"
                    disabled={pending}
                    onClick={() => {
                      const reason = window.prompt("Why is this task being cancelled?");
                      if (reason) run(() => cancelTask({ id: task.id, reason }));
                    }}
                    type="button"
                  >
                    Cancel
                  </button>}
                </div>
              </li>
            ))}
            {!visible.length && <li className="tasks-empty">Nothing open for {role === "All" ? "anyone" : role} today.</li>}
          </ul>
        </>
      )}

      {tab === "done" && (
        <ul className="tasks-list">
          {done.map((task) => (
            <li className={task.status === "CANCELLED" ? "is-cancelled" : "is-done"} key={task.id}>
              <div>
                <strong>{task.title}</strong>
                <small>{task.status === "DONE" ? "Done" : "Cancelled"} by {task.completedBy ?? "—"} at {task.completedAt}{task.note ? ` · ${task.note}` : ""}</small>
              </div>
              {task.photoId && <a className="tasks-photo" href={`/api/proof-photos/${task.photoId}`} target="_blank" rel="noreferrer">Photo</a>}
            </li>
          ))}
          {!done.length && <li className="tasks-empty">Nothing completed yet today.</li>}
        </ul>
      )}

      {canManage && tab === "checklists" && (
        <div className="tasks-checklists">
          {checklists.map((list) => (
            <section className="admin-bookings-panel" key={list.id}>
              <h2>{list.name} <small>{list.role} · due {list.dueTime}{list.isActive ? "" : " · paused"}</small></h2>
              <ol>
                {list.items.map((item) => (
                  <li key={item.id}>
                    <span>{item.label}{item.requiresPhoto && <em> · photo</em>}</span>
                    <button disabled={pending} onClick={() => run(() => deleteChecklistItem({ id: item.id }))} type="button">Remove</button>
                  </li>
                ))}
              </ol>
              <form className="tasks-inline" onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const data = Object.fromEntries(new FormData(form));
                run(() => saveChecklistItem({ ...data, templateId: list.id, requiresPhoto: data.requiresPhoto === "on" }), () => form.reset());
              }}>
                <input name="label" placeholder="New item" required maxLength={200} />
                <label className="tasks-check"><input name="requiresPhoto" type="checkbox" /> Photo</label>
                <button className="button button-dark" disabled={pending} type="submit">Add</button>
              </form>
            </section>
          ))}
          <form className="admin-bookings-panel tasks-add" onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            run(() => saveChecklist(Object.fromEntries(new FormData(form))), () => form.reset());
          }}>
            <h2>New checklist</h2>
            <div className="tasks-row">
              <label>Name<input name="name" required maxLength={80} placeholder="Pre-show" /></label>
              <label>For<select name="role" defaultValue="Manager">{roles.map((value) => <option key={value}>{value}</option>)}</select></label>
              <label>Due time<input name="dueTime" type="time" required defaultValue="18:00" /></label>
            </div>
            <button className="button button-dark" disabled={pending} type="submit">Create checklist</button>
          </form>
        </div>
      )}

      {canManage && addingTask && (
        <div className="admin-event-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAddingTask(false); }}>
          <section aria-labelledby="add-task-title" aria-modal="true" className="admin-event-modal training-modal training-editor" role="dialog">
            <header className="training-modal-header">
              <div>
                <p className="eyebrow">Operations · Tasks</p>
                <h2 id="add-task-title">Add a task</h2>
              </div>
              <button aria-label="Close form" className="training-modal-close" onClick={() => setAddingTask(false)} type="button">×</button>
            </header>
            {error && <p className="admin-event-error" role="alert">{error}</p>}
            <form className="training-form" onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const data = Object.fromEntries(new FormData(form));
              run(() => addTask({ ...data, requiresPhoto: data.requiresPhoto === "on" }), () => {
                form.reset();
                setAddingTask(false);
              });
            }}>
              <label>Task<input name="title" required maxLength={200} placeholder="Replace bulb above table 12" /></label>
              <div className="tasks-row">
                <label>For<select name="role" defaultValue="Manager">{roles.map((value) => <option key={value}>{value}</option>)}</select></label>
                <label>Due date<input name="dueDate" type="date" defaultValue={todayIso} /></label>
                <label>Due time<input name="dueTime" type="time" defaultValue="17:00" /></label>
              </div>
              <label>Details (optional)<input name="details" maxLength={1000} /></label>
              <label className="tasks-check"><input name="requiresPhoto" type="checkbox" /> Photo required to close</label>
              <div className="admin-event-modal-actions">
                <button className="button button-outline" onClick={() => setAddingTask(false)} type="button">Cancel</button>
                <button className="button button-dark" disabled={pending} type="submit">Add task</button>
              </div>
            </form>
          </section>
        </div>
      )}

      {completing && (
        <div className="admin-event-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCompleting(null); }}>
          <section aria-labelledby="complete-title" aria-modal="true" className="admin-event-modal tasks-modal" role="dialog">
            <h2 id="complete-title">{completing.title}</h2>
            <form onSubmit={onComplete}>
              <label>
                Photo {completing.requiresPhoto ? "(required)" : "(optional)"}
                <input
                  accept="image/*"
                  capture="environment"
                  onChange={async (event) => {
                    const file = event.currentTarget.files?.[0];
                    setPhoto(file ? await compressPhoto(file) : "");
                  }}
                  type="file"
                />
              </label>
              {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a data URL */}
              {photo && <img alt="Proof preview" className="tasks-preview" src={photo} />}
              <label>Note (optional)<input name="note" maxLength={1000} placeholder="Walk-in 38°F" /></label>
              <div className="admin-event-modal-actions">
                <button className="button button-outline" onClick={() => setCompleting(null)} type="button">Back</button>
                <button className="button button-dark" disabled={pending || (completing.requiresPhoto && !photo)} type="submit">Mark done</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

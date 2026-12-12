"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markFeedbackHandled } from "@/app/(admin)/admin/feedback/actions";

type Item = { id: string; rating: number; comment: string | null; when: string; guest: string; status: string; handled: string | null };

export function AdminFeedback({ items, average, count }: { items: Item[]; average: number | null; count: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const open = items.filter((item) => item.rating <= 3 && item.status === "NEW").length;

  return (
    <section className="admin-events-page admin-tasks-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Marketing</p>
          <h1>Guest feedback</h1>
          <p>Ratings from the feedback page (camelot website /feedback). 1 to 3 stars create a call-back task for a manager.</p>
        </div>
      </header>
      {notice && <p aria-live="polite" className="admin-event-notice">{notice}<button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button></p>}
      {error && <p className="admin-event-error" role="alert">{error}</p>}
      <div className="tasks-summary">
        <article><span>Average, last 30 days</span><strong>{average === null ? "—" : `${average.toFixed(1)} ★`}</strong></article>
        <article><span>Responses, last 30 days</span><strong>{count}</strong></article>
        <article className={open ? "is-alert" : ""}><span>Unhappy guests to call</span><strong>{open}</strong></article>
      </div>
      <ul className="tasks-list">
        {items.map((item) => (
          <li className={item.rating <= 3 && item.status === "NEW" ? "is-overdue" : item.status === "HANDLED" ? "is-done" : ""} key={item.id}>
            <div>
              <strong>{"★".repeat(item.rating)}{"☆".repeat(5 - item.rating)}</strong>
              {item.comment && <p>{item.comment}</p>}
              <small>{item.when} · {item.guest}{item.handled ? ` · Handled by ${item.handled}` : ""}</small>
            </div>
            {item.rating <= 3 && item.status === "NEW" && (
              <div className="tasks-actions">
                <button
                  className="button button-dark"
                  disabled={pending}
                  onClick={() => {
                    const note = window.prompt("What did you do? (called, offered, invited back)");
                    if (!note) return;
                    setNotice("");
                    setError("");
                    startTransition(async () => {
                      const result = await markFeedbackHandled({ id: item.id, note });
                      if (result.success) {
                        setNotice(result.message);
                        router.refresh();
                      } else setError(result.message);
                    });
                  }}
                  type="button"
                >
                  Mark handled
                </button>
              </div>
            )}
          </li>
        ))}
        {!items.length && <li className="tasks-empty">No feedback yet.</li>}
      </ul>
    </section>
  );
}

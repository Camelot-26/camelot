"use client";

import { useState, useTransition } from "react";
import { joinFoundingList } from "@/app/(public)/founding-list/actions";

export function FoundingListForm() {
  const [status, setStatus] = useState<string>("");
  const [done, setDone] = useState(false);
  const [pending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="founding-success" role="status">
        <h3>Welcome to the Round Table.</h3>
        <p>{status}</p>
      </div>
    );
  }

  return (
    <form
      className="founding-form"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        setStatus("");
        startTransition(async () => {
          const result = await joinFoundingList(formData);
          if (result.success) {
            setDone(true);
            setStatus(
              result.alreadyJoined
                ? "You are already on the founding list. We will be in touch before opening."
                : "You are on the founding list. Founding members hear first about opening night, presale tables and member perks.",
            );
          } else {
            setStatus(result.message);
          }
        });
      }}
    >
      <div className="founding-fields">
        <label>
          Name
          <input name="name" autoComplete="name" required maxLength={120} />
        </label>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required maxLength={254} />
        </label>
        <label>
          Mobile (optional)
          <input name="phone" type="tel" autoComplete="tel" maxLength={40} />
        </label>
      </div>
      <input
        className="founding-honeypot"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />
      <button className="button primary" type="submit" disabled={pending}>
        {pending ? "Joining…" : "Join the founding list"} <span>↗</span>
      </button>
      <p className="founding-status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}

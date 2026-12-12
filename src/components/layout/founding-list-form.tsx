"use client";

import { useState, useTransition } from "react";
import { joinFoundingList } from "@/app/(public)/founding-list/actions";
import { MONTH_NAMES } from "@/lib/rewards";

const DAYS = Array.from({ length: 31 }, (_, index) => index + 1);

function MonthDayPicker({ label, prefix }: { label: string; prefix: string }) {
  return (
    <fieldset className="founding-date">
      <legend>{label}</legend>
      <select name={`${prefix}Month`} aria-label={`${label} month`} defaultValue="">
        <option value="">Month</option>
        {MONTH_NAMES.map((month, index) => (
          <option key={month} value={index + 1}>
            {month}
          </option>
        ))}
      </select>
      <select name={`${prefix}Day`} aria-label={`${label} day`} defaultValue="">
        <option value="">Day</option>
        {DAYS.map((day) => (
          <option key={day} value={day}>
            {day}
          </option>
        ))}
      </select>
    </fieldset>
  );
}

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
                ? "Your details are updated. We will be in touch before opening."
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
          Mobile
          <input name="phone" type="tel" autoComplete="tel" required maxLength={40} />
        </label>
        <div className="founding-dates">
          <MonthDayPicker label="Birthday (optional)" prefix="birth" />
          <MonthDayPicker label="Anniversary (optional)" prefix="anniversary" />
        </div>
        <label className="founding-check">
          <input name="emailConsent" type="checkbox" defaultChecked />
          <span>Email me Camelot news, presales and member offers.</span>
        </label>
        <label className="founding-check">
          <input name="smsConsent" type="checkbox" />
          <span>
            Text me reward reminders and offers. Message and data rates may apply; reply STOP to
            opt out.
          </span>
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

"use client";

import { useEffect, useState, useTransition } from "react";
import { joinFoundingList } from "@/app/(public)/founding-list/actions";
import { MONTH_NAMES } from "@/lib/rewards";
import { CamelotCard } from "@/components/rewards/camelot-card";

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

export function FoundingListForm({ variant = "opening" }: { variant?: "opening" | "rewards" }) {
  const [status, setStatus] = useState<string>("");
  const [done, setDone] = useState(false);
  const [card, setCard] = useState<{ number: string; name: string; level: string; qrSvg: string; emailSent: boolean; hasAccount: boolean; email: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const [referral, setReferral] = useState("");
  // A friend's referral link (/rewards?ref=CM12345678) credits them once this guest pays their first bill.
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) setReferral(ref.slice(0, 20));
  }, []);

  if (done) {
    return (
      <div className="founding-success" role="status">
        <h3>{variant === "rewards" ? "Welcome to Camelot Rewards." : "You're on the list."}</h3>
        {card?.number && (
          <CamelotCard footnote="Member" level={card.level} name={card.name} number={card.number} tier={card.level === "PENDRAGON" ? "Pendragon" : card.level === "CHAMPION" ? "Champion" : "Knight"} />
        )}
        <p>{status}</p>
        {card?.qrSvg && (
          <div className="founding-card-scan">
            <div aria-label={`Scan code for card ${card.number}`} className="founding-card-qr" dangerouslySetInnerHTML={{ __html: card.qrSvg }} role="img" />
            <p>Show this code at the host stand. Take a screenshot to keep it handy.</p>
          </div>
        )}
        {card?.number && (
          <p className="founding-card-note">
            Your card number is {card.number}.{" "}
            {card.emailSent
              ? <>We emailed {card.email} a link to set your password and open your account. Your card and rewards are waiting there.</>
              : card.hasAccount
                ? <>Your card is in your account. <a href="/login?role=customer">Sign in</a> to see it.</>
                : <>Show it when you arrive, or <a href="/register">create an account</a> to keep the card on your phone.</>}
          </p>
        )}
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
            setCard({ number: result.cardNumber, name: result.name, level: result.level, qrSvg: result.qrSvg, emailSent: result.accountEmailSent, hasAccount: result.hasAccount, email: String(formData.get("email") ?? "") });
            setStatus(
              result.alreadyJoined
                ? "Your details are updated. We will be in touch before opening."
                : variant === "rewards"
                  ? "You are a Camelot Knight. Dessert on us is waiting on your card for your first visit, and every dollar you spend earns points."
                  : "You are on the Opening List. Members hear first about opening night, presale tables and member perks.",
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
      <input name="ref" type="hidden" value={referral} />
      <button className="button primary" type="submit" disabled={pending}>
        {pending ? "Joining…" : variant === "rewards" ? "Join Camelot Rewards, free" : "Join the Opening List"} <span>↗</span>
      </button>
      <p className="founding-status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkInGuest, type CheckInResult } from "@/app/(admin)/admin/rewards/actions";
import { CamelotCard } from "@/components/rewards/camelot-card";

/** Host stand: scan or type a card number, a mobile, or the last 4 digits. */
export function AdminCheckIn() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [total, setTotal] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);

  function run(payload: Record<string, unknown>) {
    start(async () => {
      const outcome = await checkInGuest(payload);
      setResult(outcome);
      if (outcome.success) {
        setQuery("");
        setName("");
        setTotal("");
        router.refresh();
      }
    });
  }

  const steps = result?.success ? result.message.split(/(?<=\.)\s+/).filter(Boolean) : [];

  return (
    <section className="rewards-checkin" aria-labelledby="checkin-title">
      <div className="admin-bookings-panel">
        <h2 id="checkin-title">Check in a guest</h2>
        <p>Check the guest in when the bill is paid. Scan their card (a handheld scanner types the number here), or type the card number, their mobile, or the last 4 digits, then enter the bill total. Each guest counts once a day.</p>
        <form onSubmit={(event) => { event.preventDefault(); run({ query, total }); }}>
          <div className="checkin-row">
            <input aria-label="Card number or mobile" autoComplete="off" autoFocus onChange={(event) => setQuery(event.target.value)} placeholder="CM 4471 2208 or 0302" required value={query} />
            <input aria-label="Bill total" className="checkin-total" inputMode="decimal" min="0.01" onChange={(event) => setTotal(event.target.value)} placeholder="Bill total $" required step="0.01" type="number" value={total} />
            <button className="button button-dark" disabled={pending} type="submit">{pending ? "Checking…" : "Check in"}</button>
          </div>
          {result && !result.success && result.canAdd && (
            <div className="checkin-row">
              <input aria-label="Guest name" onChange={(event) => setName(event.target.value)} placeholder="Guest name (optional)" value={name} />
              <button className="button" disabled={pending} onClick={() => run({ query, total, add: true, name })} type="button">Add and check in</button>
            </div>
          )}
        </form>
        {result && !result.success && <p className="admin-event-error" role="alert">{result.message}</p>}
        {result && !result.success && result.matches && (
          <div className="checkin-matches">
            {result.matches.map((match) => (
              <button className="button" key={match.id} onClick={() => run({ guestId: match.id, total })} type="button">{match.name} · {match.phoneEnd} · {match.cardCode}</button>
            ))}
          </div>
        )}
      </div>
      <div className="admin-bookings-panel checkin-result" aria-live="polite">
        {result?.success ? (
          <>
            <CamelotCard footnote={result.guest.level === "GOLD" ? "Gold" : `${result.guest.visitsThisYear} of 5 to Gold`} level={result.guest.level} name={result.guest.name} number={result.guest.cardCode} tier={result.guest.level === "GOLD" ? "Gold" : "Member"} />
            <p><strong>{result.guest.name}</strong> · {result.guest.phone} · visit {result.guest.visitCount}</p>
            <ul className="checkin-steps">{steps.map((step) => <li key={step}>{step}</li>)}</ul>
            {result.guest.notes && <p>Note: {result.guest.notes}</p>}
          </>
        ) : (
          <p>The guest’s card, visit number, gifts ready and what to do next appear here.</p>
        )}
      </div>
    </section>
  );
}

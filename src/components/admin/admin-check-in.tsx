"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { checkInGuest, redeemRewardCard, type CheckInResult } from "@/app/(admin)/admin/rewards/actions";
import { CamelotCard } from "@/components/rewards/camelot-card";

/** Host stand: scan or type a card number, a mobile, or the last 4 digits. */
export function AdminCheckIn() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [total, setTotal] = useState("");
  const [result, setResult] = useState<CheckInResult | null>(null);
  const [used, setUsed] = useState<Record<string, string>>({});

  function useOffer(code: string) {
    start(async () => {
      const outcome = await redeemRewardCard({ code });
      setUsed((prev) => ({ ...prev, [code]: outcome.message }));
      if (outcome.success) router.refresh();
    });
  }

  function run(payload: Record<string, unknown>) {
    start(async () => {
      const outcome = await checkInGuest(payload);
      setResult(outcome);
      if (outcome.success) {
        setQuery("");
        setName("");
        setTotal("");
        setUsed({});
        router.refresh();
      }
    });
  }

  const steps = result?.success ? result.message.split(/(?<=\.)\s+/).filter(Boolean) : [];

  return (
    <section className="rewards-checkin" aria-labelledby="checkin-title">
      <div className="admin-bookings-panel">
        <h2 id="checkin-title">Check in a guest</h2>
        <p>Card number, mobile or last 4 digits, then the bill total. To only see a guest&apos;s points and offers, press Look up.</p>
        <form onSubmit={(event) => { event.preventDefault(); run({ query, total }); }}>
          <div className="checkin-row">
            <input aria-label="Card number or mobile" autoComplete="off" autoFocus onChange={(event) => setQuery(event.target.value)} placeholder="CM 4471 2208 or 0302" required value={query} />
            <input aria-label="Bill total" className="checkin-total" inputMode="decimal" min="0.01" onChange={(event) => setTotal(event.target.value)} placeholder="Bill total $" required step="0.01" type="number" value={total} />
            <button className="button button-dark" disabled={pending} type="submit">{pending ? "Checking…" : "Check in"}</button>
            <button className="button" disabled={pending || !query} onClick={() => run({ query, lookup: true })} type="button">Look up</button>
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
              <button className="button" key={match.id} onClick={() => run({ guestId: match.id, total, lookup: !total })} type="button">{match.name} · {match.phoneEnd} · {match.cardCode}</button>
            ))}
          </div>
        )}
      </div>
      <div className="admin-bookings-panel checkin-result" aria-live="polite">
        {result?.success ? (
          <>
            <CamelotCard footnote={`${result.guest.points} points`} level={result.guest.level} name={result.guest.name} number={result.guest.cardCode} tier={result.guest.levelName} />
            <p><strong>{result.guest.name}</strong> · {result.guest.levelName} · {result.guest.phone} · visit {result.guest.visitCount} · {result.guest.points} points</p>
            <ul className="checkin-steps">{steps.map((step) => <li key={step}>{step}</li>)}</ul>
            {result.guest.offers.length > 0 && (
              <div className="checkin-offers">
                <h3>Ready to use</h3>
                {result.guest.offers.map((offer) => (
                  <div className="checkin-offer" key={offer.code}>
                    <span><strong>{offer.offer}</strong><small>{offer.code} · until {offer.expires}{offer.minSpend ? ` · bill $${offer.minSpend.toFixed(0)}+` : ""}</small></span>
                    {used[offer.code]
                      ? <small className="checkin-offer-done">{used[offer.code]}</small>
                      : <button className="button" disabled={pending} onClick={() => useOffer(offer.code)} type="button">Mark used</button>}
                  </div>
                ))}
              </div>
            )}
            {result.guest.notes && <p>Note: {result.guest.notes}</p>}
          </>
        ) : (
          <p>The guest’s card, points, offers ready to use and what to do next appear here.</p>
        )}
      </div>
    </section>
  );
}

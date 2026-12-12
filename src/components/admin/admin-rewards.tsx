"use client";

import { AdminCheckIn } from "@/components/admin/admin-check-in";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  issueRewardCard,
  redeemRewardCard,
  voidRewardCard,
} from "@/app/(admin)/admin/rewards/actions";
import { DEFAULT_REWARD_VALID_DAYS, REWARD_GATES } from "@/lib/rewards";

export type RewardGateStats = { gate: number; issued: number; redeemed: number; cost: number };
export type RewardCardRow = {
  id: string;
  code: string;
  gate: number;
  offer: string;
  channel: string;
  status: string;
  guest: string;
  issuedBy: string;
  issuedAt: string;
  expiresAt: string;
};

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function AdminRewards({
  cards,
  stats,
  guestsTotal,
  regulars,
  canManage = true,
}: {
  canManage?: boolean;
  cards: RewardCardRow[];
  stats: RewardGateStats[];
  guestsTotal: number;
  regulars: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [gate, setGate] = useState(1);
  const gateInfo = REWARD_GATES.find((item) => item.gate === gate) ?? REWARD_GATES[0];
  const totalCost = stats.reduce((sum, item) => sum + item.cost, 0);

  function run(action: () => Promise<{ success: boolean; message: string }>, form?: HTMLFormElement) {
    setNotice("");
    setError("");
    startTransition(async () => {
      const result = await action();
      if (result.success) {
        setNotice(result.message);
        form?.reset();
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  function onIssue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run(() => issueRewardCard({ ...data, gate }), form);
  }

  function onRedeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run(() => redeemRewardCard(data), form);
  }

  return (
    <section className="admin-events-page admin-menu-page admin-rewards-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Marketing</p>
          <h1>Rewards</h1>
          <p>
            Check guests in, give gift cards at the table, and redeem them when guests return. Five visits in a calendar year turns a member Gold through the end of the next year. Visits reset every New Year.
          </p>
        </div>
      </header>

      <AdminCheckIn />

      {notice && (
        <p aria-live="polite" className="admin-event-notice">
          {notice}
          <button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button>
        </p>
      )}
      {error && <p className="admin-event-error" role="alert">{error}</p>}

      <div className="rewards-stats">
        {stats.map((item) => (
          <article key={item.gate}>
            <span>{["1st", "2nd", "3rd"].at(item.gate - 1)} visit gift</span>
            <strong>
              {item.issued ? Math.round((item.redeemed / item.issued) * 100) : 0}%
            </strong>
            <small>
              came back · {item.redeemed} of {item.issued} cards · cost {money(item.cost)}
            </small>
          </article>
        ))}
        <article>
          <span>Regulars (3+ visits)</span>
          <strong>{regulars}</strong>
          <small>
            of {guestsTotal} guests · total reward cost {money(totalCost)}
            {regulars ? ` · ${money(totalCost / regulars)} per regular` : ""}
          </small>
        </article>
      </div>

      <div className="rewards-forms">
        <form className="admin-bookings-panel rewards-form" onSubmit={onRedeem}>
          <h2>Redeem a card</h2>
          <p>Guest is back. Enter the code from their card or phone.</p>
          <label>
            Card code
            <input name="code" placeholder="CM-4K7P9X" required autoComplete="off" />
          </label>
          <label>
            Guest phone (if the card isn&apos;t linked yet)
            <input name="phone" type="tel" placeholder="(951) 555-1234" />
          </label>
          <button className="button button-dark" disabled={pending} type="submit">
            {pending ? "Checking…" : "Redeem"}
          </button>
        </form>

        {canManage && <form className="admin-bookings-panel rewards-form" onSubmit={onIssue}>
          <h2>Log a card at the table</h2>
          <div className="rewards-gate-picker" role="radiogroup" aria-label="Which visit">
            {REWARD_GATES.map((item) => (
              <button
                aria-checked={gate === item.gate}
                className={gate === item.gate ? "active" : ""}
                key={item.gate}
                onClick={() => setGate(item.gate)}
                role="radio"
                type="button"
              >
                {item.label}
              </button>
            ))}
          </div>
          <p>{gateInfo.hint}</p>
          <label>
            Printed card code (leave blank for a digital reward)
            <input name="code" placeholder="CM-4K7P9X" autoComplete="off" />
          </label>
          <label>
            Offer written on the card
            <input key={`offer-${gate}`} name="offer" defaultValue={gateInfo.defaultOffer} required maxLength={160} />
          </label>
          <div className="rewards-row">
            <label>
              Cost to Camelot ($)
              <input key={`cost-${gate}`} name="offerCost" inputMode="decimal" defaultValue={gateInfo.defaultCost} />
            </label>
            <label>
              Valid for (days)
              <input name="validDays" inputMode="numeric" defaultValue={DEFAULT_REWARD_VALID_DAYS} />
            </label>
          </div>
          <div className="rewards-row">
            <label>
              Guest name (optional)
              <input name="guestName" maxLength={120} />
            </label>
            <label>
              Guest phone (optional)
              <input name="phone" type="tel" placeholder="(951) 555-1234" />
            </label>
          </div>
          <label>
            Note (optional)
            <input name="notes" maxLength={500} placeholder="Anniversary, loved the short rib…" />
          </label>
          <button className="button button-dark" disabled={pending} type="submit">
            {pending ? "Saving…" : "Log card"}
          </button>
        </form>}
      </div>

      <section className="admin-bookings-panel">
        <div className="admin-event-category-table-wrap">
          <table className="admin-event-category-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Visit</th>
                <th>Offer</th>
                <th>Guest</th>
                <th>Issued</th>
                <th>Expires</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {cards.map((card) => (
                <tr key={card.id}>
                  <td><strong>{card.code}</strong><br /><small>{card.channel}</small></td>
                  <td>{["1st", "2nd", "3rd"].at(card.gate - 1)}</td>
                  <td>{card.offer}</td>
                  <td>{card.guest}</td>
                  <td>{card.issuedAt}<br /><small>{card.issuedBy}</small></td>
                  <td>{card.expiresAt}</td>
                  <td>{card.status.toLowerCase()}</td>
                  <td>
                    {canManage && card.status === "ISSUED" && (
                      <div className="admin-event-row-actions">
                        <button
                          disabled={pending}
                          onClick={() => {
                            if (window.confirm(`Cancel card ${card.code}? It can no longer be redeemed.`)) {
                              run(() => voidRewardCard({ id: card.id }));
                            }
                          }}
                          type="button"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {!cards.length && (
                <tr>
                  <td className="admin-event-empty" colSpan={8}>
                    No cards yet. Log the first card from the form above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  );
}

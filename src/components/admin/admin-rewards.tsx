"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { issueRewardCard, voidRewardCard } from "@/app/(admin)/admin/rewards/actions";
import { DEFAULT_REWARD_VALID_DAYS } from "@/lib/rewards";

export type RewardCardRow = {
  id: string;
  code: string;
  type: string;
  offer: string;
  channel: string;
  status: string;
  guest: string;
  issuedBy: string;
  issuedAt: string;
  expiresAt: string;
};

export type RewardStats = {
  knights: number;
  champions: number;
  pendragons: number;
  pointsOutstanding: number;
  givenThisMonth: number;
  usedThisMonth: number;
  costThisMonth: number;
  regulars: number;
  guestsTotal: number;
};

export type OfferRuleRow = {
  key: string;
  title: string;
  trigger: string;
  offer: string;
  cost: number;
  validDays: number;
  minSpend: number | null;
  points: number | null;
  days: number[];
  enabled: boolean;
};

const money = (value: number) =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function AdminRewards({
  cards,
  stats,
  canManage = true,
  canSetRules = false,
}: {
  canManage?: boolean;
  canSetRules?: boolean;
  cards: RewardCardRow[];
  stats: RewardStats;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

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
    run(() => issueRewardCard(Object.fromEntries(new FormData(form))), form);
  }

  return (
    <section className="admin-events-page admin-menu-page admin-rewards-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Guests</p>
          <h1>Rewards</h1>
          <p>
            Members, points and every offer given. Guests are checked in on the <Link href="/admin/check-in">Check-in</Link> screen.
            {canSetRules ? <> Offer settings are in <Link href="/admin/settings/rewards">Settings → Reward rules</Link>.</> : null}
          </p>
        </div>
      </header>

      {notice && (
        <p aria-live="polite" className="admin-event-notice">
          {notice}
          <button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button>
        </p>
      )}
      {error && <p className="admin-event-error" role="alert">{error}</p>}

      <div className="rewards-stats">
        <article>
          <span>Members</span>
          <strong>{stats.knights + stats.champions + stats.pendragons}</strong>
          <small>Knights {stats.knights} · Champions {stats.champions} · Pendragons {stats.pendragons}</small>
        </article>
        <article>
          <span>Points not yet used</span>
          <strong>{stats.pointsOutstanding.toLocaleString("en-US")}</strong>
          <small>about {money((stats.pointsOutstanding / 500) * 20)} in future rewards at menu prices</small>
        </article>
        <article>
          <span>Offers this month</span>
          <strong>{stats.givenThisMonth}</strong>
          <small>{stats.usedThisMonth} used · cost {money(stats.costThisMonth)}</small>
        </article>
        <article>
          <span>Regulars (3+ visits)</span>
          <strong>{stats.regulars}</strong>
          <small>of {stats.guestsTotal} guests</small>
        </article>
      </div>

      <div className="rewards-forms">
        {canManage && (
          <details className="admin-bookings-panel rewards-give">
            <summary>Give an offer</summary>
          <form className="rewards-form" onSubmit={onIssue}>
            <p>For a one-off: a thank-you, an apology, a regular you want to look after. It goes into the guest&apos;s account and is emailed to them.</p>
            <label>
              Guest card number or mobile
              <input name="phone" placeholder="CM 4471 2208 or (951) 555-1234" />
            </label>
            <label>
              What the guest gets
              <input name="offer" required maxLength={160} placeholder="Dessert on us" />
            </label>
            <div className="rewards-row">
              <label>
                Cost to Camelot ($)
                <input name="offerCost" inputMode="decimal" />
              </label>
              <label>
                Good for (days)
                <input name="validDays" inputMode="numeric" defaultValue={DEFAULT_REWARD_VALID_DAYS} />
              </label>
            </div>
            <div className="rewards-row">
              <label>
                Guest name (optional)
                <input name="guestName" maxLength={120} />
              </label>
              <label>
                Printed card code (optional)
                <input name="code" placeholder="CM-4K7P9X" autoComplete="off" />
              </label>
            </div>
            <label>
              Note (optional)
              <input name="notes" maxLength={500} placeholder="Long wait on Friday, sorry gift" />
            </label>
            <button className="button button-dark" disabled={pending} type="submit">
              {pending ? "Saving…" : "Give offer"}
            </button>
          </form>
          </details>
        )}
      </div>

      <section className="admin-bookings-panel">
        <h2>Offers</h2>
        <div className="admin-event-category-table-wrap">
          <table className="admin-event-category-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Type</th>
                <th>Offer</th>
                <th>Guest</th>
                <th>Given</th>
                <th>Good until</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {cards.map((card) => (
                <tr key={card.id}>
                  <td><strong>{card.code}</strong><br /><small>{card.channel}</small></td>
                  <td>{card.type}</td>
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
                            if (window.confirm(`Cancel offer ${card.code}? It can no longer be used.`)) {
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
                    No offers yet. They appear here as guests join, pay and qualify.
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

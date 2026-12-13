"use client";

import { AdminCheckIn } from "@/components/admin/admin-check-in";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  issueRewardCard,
  redeemRewardCard,
  setPendragonInvite,
  updateOfferRule,
  voidRewardCard,
} from "@/app/(admin)/admin/rewards/actions";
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
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function RuleRow({ rule, canEdit, onSave, pending }: { rule: OfferRuleRow; canEdit: boolean; pending: boolean; onSave: (data: Record<string, unknown>) => void }) {
  const [enabled, setEnabled] = useState(rule.enabled);
  const [days, setDays] = useState<number[]>(rule.days);
  const noValidity = rule.key === "double_points" || rule.key === "referral";
  return (
    <tr>
      <td>
        <strong>{rule.title}</strong>
        <br />
        <small>{rule.trigger}</small>
      </td>
      <td colSpan={canEdit ? 1 : 1}>
        {canEdit ? (
          <form
            className="offer-rule-form"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              const data = Object.fromEntries(new FormData(event.currentTarget));
              onSave({ ...data, key: rule.key, enabled, days });
            }}
          >
            <label className="offer-rule-on">
              <input checked={enabled} onChange={(event) => setEnabled(event.target.checked)} type="checkbox" /> On
            </label>
            <label>What the guest gets<input defaultValue={rule.offer} maxLength={160} name="offer" required /></label>
            {rule.key === "double_points" && (
              <fieldset className="offer-rule-days">
                <legend>Nights</legend>
                {WEEKDAYS.map((day, index) => (
                  <label key={day}>
                    <input checked={days.includes(index)} onChange={(event) => setDays((prev) => (event.target.checked ? [...prev, index] : prev.filter((d) => d !== index)))} type="checkbox" /> {day}
                  </label>
                ))}
              </fieldset>
            )}
            {rule.key === "referral" && <label>Points<input defaultValue={rule.points ?? 250} inputMode="numeric" name="points" /></label>}
            {!noValidity && <label>Good for (days, 0 = whole month or quarter)<input defaultValue={rule.validDays} inputMode="numeric" name="validDays" /></label>}
            {noValidity && <input name="validDays" type="hidden" value="0" />}
            {rule.key === "points_reward" && <label>Minimum bill ($)<input defaultValue={rule.minSpend ?? ""} inputMode="decimal" name="minSpend" /></label>}
            <label>Cost to Camelot ($)<input defaultValue={rule.cost} inputMode="decimal" name="cost" /></label>
            <button className="button" disabled={pending} type="submit">Save</button>
          </form>
        ) : (
          <>
            {rule.offer}
            {rule.key === "double_points" && <small> · {rule.days.map((d) => WEEKDAYS[d]).join(", ") || "no nights set"}</small>}
            <br />
            <small>{rule.enabled ? "On" : "Off"} · cost {money(rule.cost)}</small>
          </>
        )}
      </td>
    </tr>
  );
}

export function AdminRewards({
  cards,
  stats,
  rules,
  canManage = true,
  canSetRules = false,
}: {
  canManage?: boolean;
  canSetRules?: boolean;
  cards: RewardCardRow[];
  stats: RewardStats;
  rules: OfferRuleRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [invite, setInvite] = useState("");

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

  function onRedeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    run(() => redeemRewardCard(Object.fromEntries(new FormData(form))), form);
  }

  return (
    <section className="admin-events-page admin-menu-page admin-rewards-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Marketing</p>
          <h1>Rewards</h1>
          <p>
            Check guests in when they pay and their points are added. Every 500 points becomes a $20 reward, and offers go into guests&apos; accounts automatically. Knights earn 1 point per $1, Champions 2 and Pendragons 5.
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
        <article>
          <span>Members</span>
          <strong>{stats.knights + stats.champions + stats.pendragons}</strong>
          <small>{stats.knights} Knights · {stats.champions} Champions · {stats.pendragons} Pendragons</small>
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

      <section className="admin-bookings-panel offer-rules" aria-labelledby="offer-rules-title">
        <h2 id="offer-rules-title">Automatic offers</h2>
        <p>
          The system checks every guest each night and right after every bill. When a guest qualifies, the offer goes into their account and they get an email. Nobody needs to send anything.
          {canSetRules ? " Change an offer and press Save." : " The owner or GM can change these."}
        </p>
        <div className="admin-event-category-table-wrap">
          <table className="admin-event-category-table">
            <thead>
              <tr><th>Offer</th><th>{canSetRules ? "Settings" : "What the guest gets"}</th></tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <RuleRow canEdit={canSetRules} key={rule.key} onSave={(data) => run(() => updateOfferRule(data))} pending={pending} rule={rule} />
              ))}
            </tbody>
          </table>
        </div>
        {canSetRules && (
          <form
            className="rewards-row offer-invite"
            onSubmit={(event) => {
              event.preventDefault();
            }}
          >
            <label>
              Pendragon by invitation: guest card number or mobile
              <input onChange={(event) => setInvite(event.target.value)} placeholder="CM 4471 2208 or (951) 555-1234" value={invite} />
            </label>
            <div className="offer-invite-actions">
              <button className="button button-dark" disabled={pending || !invite} onClick={() => run(() => setPendragonInvite({ query: invite, on: true }))} type="button">Make Pendragon</button>
              <button className="button" disabled={pending || !invite} onClick={() => run(() => setPendragonInvite({ query: invite, on: false }))} type="button">Remove invitation</button>
            </div>
          </form>
        )}
      </section>

      <div className="rewards-forms">
        <form className="admin-bookings-panel rewards-form" onSubmit={onRedeem}>
          <h2>Use an offer</h2>
          <p>Enter the offer code from the guest&apos;s phone or card. Offers also show on check-in with a Mark used button.</p>
          <label>
            Offer code
            <input name="code" placeholder="CM-4K7P9X" required autoComplete="off" />
          </label>
          <label>
            Guest phone (if the offer isn&apos;t linked yet)
            <input name="phone" type="tel" placeholder="(951) 555-1234" />
          </label>
          <button className="button button-dark" disabled={pending} type="submit">
            {pending ? "Checking…" : "Mark used"}
          </button>
        </form>

        {canManage && (
          <form className="admin-bookings-panel rewards-form" onSubmit={onIssue}>
            <h2>Give an offer</h2>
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

"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { setPendragonInvite, updateOfferRule } from "@/app/(admin)/admin/rewards/actions";
import type { OfferRuleRow } from "@/components/admin/admin-rewards";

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
            {!noValidity && <label>Good for (days, 0 = rest of the month)<input defaultValue={rule.validDays} inputMode="numeric" name="validDays" /></label>}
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


/** Settings → Rewards: the automatic offers and Pendragon invitations. Owner and GM. */
export function AdminOfferSettings({ rules, canEdit }: { rules: OfferRuleRow[]; canEdit: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [invite, setInvite] = useState("");

  function run(action: () => Promise<{ success: boolean; message: string }>) {
    setNotice("");
    setError("");
    startTransition(async () => {
      const result = await action();
      if (result.success) {
        setNotice(result.message);
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <section className="admin-events-page admin-menu-page admin-rewards-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Settings</p>
          <h1>Reward rules</h1>
          <p>Knights earn 1 point per $1, Champions 2 and Pendragons 5. Every 500 points becomes a $20 reward. The offers below go into guests&apos; accounts by themselves, with an email.</p>
        </div>
      </header>
      {notice && (
        <p aria-live="polite" className="admin-event-notice">
          {notice}
          <button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button>
        </p>
      )}
      {error && <p className="admin-event-error" role="alert">{error}</p>}

      <section className="admin-bookings-panel offer-rules" aria-labelledby="offer-rules-title">
        <h2 id="offer-rules-title">Automatic offers</h2>
        <p>Checked every night and right after every bill. Change an offer and press Save.</p>
        <div className="admin-event-category-table-wrap">
          <table className="admin-event-category-table">
            <thead>
              <tr><th>Offer</th><th>{canEdit ? "Settings" : "What the guest gets"}</th></tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <RuleRow canEdit={canEdit} key={rule.key} onSave={(data) => run(() => updateOfferRule(data))} pending={pending} rule={rule} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {canEdit && (
        <section className="admin-bookings-panel offer-rules">
          <h2>Pendragon by invitation</h2>
          <p>Make a guest a Pendragon without the $5,000, or remove the invitation.</p>
          <div className="rewards-row offer-invite">
            <label>
              Guest card number or mobile
              <input onChange={(event) => setInvite(event.target.value)} placeholder="CM 4471 2208 or (951) 555-1234" value={invite} />
            </label>
            <div className="offer-invite-actions">
              <button className="button button-dark" disabled={pending || !invite} onClick={() => run(() => setPendragonInvite({ query: invite, on: true }))} type="button">Make Pendragon</button>
              <button className="button" disabled={pending || !invite} onClick={() => run(() => setPendragonInvite({ query: invite, on: false }))} type="button">Remove invitation</button>
            </div>
          </div>
        </section>
      )}
    </section>
  );
}

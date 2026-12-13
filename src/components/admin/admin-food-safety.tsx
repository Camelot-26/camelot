"use client";

import { useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { logComp, logDelivery, logTemperature } from "@/app/(admin)/admin/food-safety/actions";
import { compressPhoto } from "@/lib/compress-photo";
import { COMP_REASONS, TEMP_LIMITS, TEMP_UNITS, isTempInRange, type TempKind } from "@/lib/food-safety";

type Delivery = { id: string; when: string; supplier: string; invoice: string | null; items: string; temp: number | null; frozenOk: boolean | null; lots: string | null; status: string; rejectReason: string | null; photoId: string | null; by: string | null };
type Temp = { id: string; when: string; unit: string; kind: string; temp: number; inRange: boolean; action: string | null; photoId: string | null; by: string | null };
type Comp = { id: string; when: string; item: string; amount: number; reason: string; details: string | null; guest: string | null; by: string | null };
type Tab = "receiving" | "temps" | "comps";

const money = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD" });
const statusLabel: Record<string, string> = { ACCEPTED: "Accepted", PARTIAL: "Partly rejected", REJECTED: "Rejected" };

function PhotoField({ label, onPhoto, photo }: { label: string; onPhoto: (value: string) => void; photo: string }) {
  return (
    <label>
      {label}
      <input accept="image/*" capture="environment" type="file" onChange={async (event) => {
        const file = event.currentTarget.files?.[0];
        onPhoto(file ? await compressPhoto(file) : "");
      }} />
      {photo && <span className="safety-photo-ok">Photo added</span>}
    </label>
  );
}

export function AdminFoodSafety({ deliveries, temps, comps, compTotal30, compCount30, canLog = true, canComp = true }: {
  canLog?: boolean;
  canComp?: boolean;
  deliveries: Delivery[]; temps: Temp[]; comps: Comp[]; compTotal30: number; compCount30: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<Tab>("receiving");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [photo, setPhoto] = useState("");
  const [status, setStatus] = useState("ACCEPTED");
  const [unit, setUnit] = useState<string>(TEMP_UNITS[0].unit);
  const [kind, setKind] = useState<TempKind>(TEMP_UNITS[0].kind);
  const [reading, setReading] = useState("");

  const outOfRange = reading !== "" && Number.isFinite(Number(reading)) && !isTempInRange(kind, Number(reading));
  const tempsOut24h = temps.filter((row) => !row.inRange).length;

  function submit(event: FormEvent<HTMLFormElement>, action: (data: Record<string, unknown>) => Promise<{ success: boolean; message: string }>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data: Record<string, unknown> = { ...Object.fromEntries(new FormData(form)), photo };
    setNotice("");
    setError("");
    startTransition(async () => {
      const result = await action(data);
      if (result.success) {
        setNotice(result.message);
        form.reset();
        setPhoto("");
        setStatus("ACCEPTED");
        setReading("");
        router.refresh();
      } else setError(result.message);
    });
  }

  return (
    <section className="admin-events-page admin-tasks-page admin-safety-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Operations</p>
          <h1>Food safety and comps</h1>
          <p>Every delivery, temperature reading and comp, with who recorded it and when. Records are kept and cannot be edited. Stock, use-by dates and waste are in <a href="/admin/inventory">Inventory</a>.</p>
        </div>
      </header>

      {notice && <p aria-live="polite" className="admin-event-notice">{notice}<button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button></p>}
      {error && <p className="admin-event-error" role="alert">{error}</p>}

      <div className="tasks-summary">
        <article><span>Deliveries logged</span><strong>{deliveries.length}</strong></article>
        <article className={tempsOut24h ? "is-alert" : ""}><span>Out-of-range readings</span><strong>{tempsOut24h}</strong></article>
        <article><span>Comps, last 30 days</span><strong>{money(compTotal30)}</strong><small>{compCount30} comps</small></article>
      </div>

      <div className="tasks-tabs" role="tablist">
        {([["receiving", "Receiving"], ["temps", "Temperatures"], ...(canComp ? [["comps", "Comps"]] : [])] as [Tab, string][]).map(([key, label]) => (
          <button aria-selected={tab === key} className={tab === key ? "active" : ""} key={key} onClick={() => { setTab(key); setPhoto(""); setError(""); }} role="tab" type="button">{label}</button>
        ))}
      </div>

      {tab === "receiving" && (
        <>
          {canLog && <form className="admin-bookings-panel tasks-add" onSubmit={(event) => submit(event, logDelivery)}>
            <h2>Record a delivery</h2>
            <div className="tasks-row">
              <label>Supplier<input name="supplier" required maxLength={120} /></label>
              <label>Invoice number<input name="invoiceNumber" maxLength={80} /></label>
              <label>Result
                <select name="status" value={status} onChange={(event) => setStatus(event.currentTarget.value)}>
                  <option value="ACCEPTED">Accepted</option>
                  <option value="PARTIAL">Partly rejected</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </label>
            </div>
            <label>What was delivered<input name="items" required maxLength={2000} placeholder="Chicken thighs 40 lb, salmon 20 lb, produce" /></label>
            <div className="tasks-row">
              <label>Cold items probe reading (°F)<input name="coldTempF" inputMode="decimal" placeholder={TEMP_LIMITS.cold.label} /></label>
              <label>Frozen items still frozen?
                <select name="frozenOk" defaultValue="">
                  <option value="">No frozen items</option>
                  <option value="yes">Yes, frozen solid</option>
                  <option value="no">No, signs of thawing</option>
                </select>
              </label>
              <PhotoField label="Photo of probe reading" onPhoto={setPhoto} photo={photo} />
            </div>
            <label>Lot numbers and use-by dates<input name="lotAndDates" maxLength={2000} placeholder="Salmon lot 4471, use by Dec 16" /></label>
            {status !== "ACCEPTED" && <label>What was rejected and why<input name="rejectReason" required maxLength={1000} /></label>}
            <button className="button button-dark" disabled={pending} type="submit">Record delivery</button>
          </form>}
          <table className="admin-tonight-table safety-table">
            <thead><tr><th>When</th><th>Supplier</th><th>Items</th><th>Checks</th><th>Result</th><th>By</th></tr></thead>
            <tbody>
              {deliveries.map((row) => (
                <tr key={row.id} className={row.status !== "ACCEPTED" ? "is-alert" : ""}>
                  <td>{row.when}</td>
                  <td><strong>{row.supplier}</strong>{row.invoice && <small><br />Invoice {row.invoice}</small>}</td>
                  <td>{row.items}{row.lots && <small><br />{row.lots}</small>}</td>
                  <td>{row.temp !== null ? `${row.temp}°F` : "—"}{row.frozenOk !== null && <><br /><small>{row.frozenOk ? "Frozen OK" : "Thawing"}</small></>}{row.photoId && <><br /><a href={`/api/proof-photos/${row.photoId}`} target="_blank" rel="noreferrer">Photo</a></>}</td>
                  <td>{statusLabel[row.status] ?? row.status}{row.rejectReason && <small><br />{row.rejectReason}</small>}</td>
                  <td>{row.by ?? "—"}</td>
                </tr>
              ))}
              {!deliveries.length && <tr><td colSpan={6} className="admin-tonight-empty">No deliveries recorded yet.</td></tr>}
            </tbody>
          </table>
        </>
      )}

      {tab === "temps" && (
        <>
          {canLog && <form className="admin-bookings-panel tasks-add" onSubmit={(event) => submit(event, logTemperature)}>
            <h2>Record a temperature</h2>
            <div className="tasks-row">
              <label>Unit
                <select name="unit" value={unit} onChange={(event) => {
                  const next = TEMP_UNITS.find((item) => item.unit === event.currentTarget.value);
                  setUnit(event.currentTarget.value);
                  if (next) setKind(next.kind);
                }}>
                  {TEMP_UNITS.map((item) => <option key={item.unit}>{item.unit}</option>)}
                </select>
              </label>
              <label>Type
                <select name="kind" value={kind} onChange={(event) => setKind(event.currentTarget.value as TempKind)}>
                  <option value="cold">Cold ({TEMP_LIMITS.cold.label})</option>
                  <option value="frozen">Frozen ({TEMP_LIMITS.frozen.label})</option>
                  <option value="hot">Hot holding ({TEMP_LIMITS.hot.label})</option>
                </select>
              </label>
              <label>Reading (°F)<input name="tempF" inputMode="decimal" required value={reading} onChange={(event) => setReading(event.currentTarget.value)} /></label>
            </div>
            {outOfRange && <label className="safety-warning">Out of range. What did you do about it?<input name="correctiveAction" required maxLength={1000} placeholder="Moved product to walk-in, called repair" /></label>}
            <PhotoField label="Photo of thermometer (optional)" onPhoto={setPhoto} photo={photo} />
            <button className="button button-dark" disabled={pending} type="submit">Record reading</button>
          </form>}
          <table className="admin-tonight-table safety-table">
            <thead><tr><th>When</th><th>Unit</th><th>Reading</th><th>Action taken</th><th>By</th></tr></thead>
            <tbody>
              {temps.map((row) => (
                <tr key={row.id} className={row.inRange ? "" : "is-alert"}>
                  <td>{row.when}</td>
                  <td>{row.unit}</td>
                  <td><strong>{row.temp}°F</strong> {row.inRange ? "OK" : "Out of range"}{row.photoId && <><br /><a href={`/api/proof-photos/${row.photoId}`} target="_blank" rel="noreferrer">Photo</a></>}</td>
                  <td>{row.action ?? "—"}</td>
                  <td>{row.by ?? "—"}</td>
                </tr>
              ))}
              {!temps.length && <tr><td colSpan={5} className="admin-tonight-empty">No readings recorded yet.</td></tr>}
            </tbody>
          </table>
        </>
      )}

      {canComp && tab === "comps" && (
        <>
          <form className="admin-bookings-panel tasks-add" onSubmit={(event) => submit(event, logComp)}>
            <h2>Record a comp</h2>
            <div className="tasks-row">
              <label>What was comped<input name="item" required maxLength={160} placeholder="Short rib entrée" /></label>
              <label>Menu price ($)<input name="amount" inputMode="decimal" required /></label>
              <label>Reason
                <select name="reason" defaultValue={COMP_REASONS[0]}>
                  {COMP_REASONS.map((reason) => <option key={reason}>{reason}</option>)}
                </select>
              </label>
            </div>
            <div className="tasks-row">
              <label>Guest phone (optional)<input name="guestPhone" type="tel" /></label>
              <label>Details<input name="details" maxLength={1000} placeholder="Steak overcooked twice" /></label>
            </div>
            <button className="button button-dark" disabled={pending} type="submit">Record comp</button>
          </form>
          <table className="admin-tonight-table safety-table">
            <thead><tr><th>When</th><th>Item</th><th>Amount</th><th>Reason</th><th>Guest</th><th>Approved by</th></tr></thead>
            <tbody>
              {comps.map((row) => (
                <tr key={row.id}>
                  <td>{row.when}</td>
                  <td>{row.item}{row.details && <small><br />{row.details}</small>}</td>
                  <td>{money(row.amount)}</td>
                  <td>{row.reason}</td>
                  <td>{row.guest ?? "—"}</td>
                  <td>{row.by ?? "—"}</td>
                </tr>
              ))}
              {!comps.length && <tr><td colSpan={6} className="admin-tonight-empty">No comps recorded yet.</td></tr>}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
}

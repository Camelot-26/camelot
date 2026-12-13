"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  archiveInventoryItem,
  findInventoryBarcode,
  moveInventory,
  saveInventoryCount,
  saveInventoryItem,
  type ScannedItem,
} from "@/app/(admin)/admin/inventory/actions";
import { INVENTORY_CATEGORIES, INVENTORY_STORAGE, INVENTORY_UNITS } from "@/lib/inventory";

export type InventoryRow = {
  id: string;
  name: string;
  category: string;
  unit: string;
  barcode: string | null;
  supplier: string | null;
  storage: string | null;
  parLevel: number;
  onHand: number;
  unitCost: number;
};
export type MovementRow = {
  id: string;
  item: string;
  unit: string;
  kind: string;
  quantity: number;
  onHandAfter: number;
  note: string | null;
  by: string | null;
  at: string;
  useBy: string | null;
};

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: n < 100 ? 2 : 0 });
const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
const KIND_LABEL: Record<string, string> = { received: "Received", used: "Used", waste: "Waste", count: "Count" };

type Detector = { detect: (source: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Reads barcodes with the phone or tablet camera, on browsers that support it. */
function CameraScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    (async () => {
      try {
        const Ctor = (window as unknown as { BarcodeDetector: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
        const detector = new Ctor({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "qr_code"] });
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (!video.current || stopped) return;
        video.current.srcObject = stream;
        await video.current.play();
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const found = await detector.detect(video.current);
            if (found[0]?.rawValue) {
              onCode(found[0].rawValue);
              return;
            }
          } catch {
            /* keep trying */
          }
          timer = window.setTimeout(tick, 300);
        };
        tick();
      } catch {
        setError("The camera could not start. Allow camera access, or type the barcode.");
      }
    })();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [onCode]);
  return (
    <div className="inv-camera">
      {error ? <p className="admin-event-error">{error}</p> : <video muted playsInline ref={video} />}
      <button className="button" onClick={onClose} type="button">Close camera</button>
    </div>
  );
}

export function AdminInventory({
  items,
  history,
  useBySoon,
  lastCount,
  canManage,
}: {
  items: InventoryRow[];
  history: MovementRow[];
  useBySoon: { id: string; item: string; useBy: string; quantity: number; unit: string }[];
  lastCount: { usageCost: number; sales: number | null; at: string } | null;
  canManage: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"stock" | "count" | "reorder" | "history">("stock");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const [canCamera, setCanCamera] = useState(false);
  const [selected, setSelected] = useState<ScannedItem>(null);
  const [kind, setKind] = useState<"received" | "used" | "waste">("received");
  const [unknownCode, setUnknownCode] = useState("");
  const [editing, setEditing] = useState<InventoryRow | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [sales, setSales] = useState("");
  const scanInput = useRef<HTMLInputElement>(null);
  const actionPanel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCanCamera(typeof window !== "undefined" && "BarcodeDetector" in window && !!navigator.mediaDevices);
  }, []);

  const lowItems = items.filter((i) => i.onHand < i.parLevel);
  const stockValue = items.reduce((sum, i) => sum + i.onHand * i.unitCost, 0);
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((i) => (category === "All" || i.category === category) && (!q || i.name.toLowerCase().includes(q) || (i.barcode ?? "").includes(q) || (i.supplier ?? "").toLowerCase().includes(q)));
  }, [items, search, category]);

  function run(action: () => Promise<{ success: boolean; message: string }>, after?: () => void) {
    setNotice("");
    setError("");
    start(async () => {
      const result = await action();
      if (result.success) {
        setNotice(result.message);
        after?.();
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  }

  function lookup(value: string) {
    const cleaned = value.trim();
    if (!cleaned) return;
    setCode(cleaned);
    setNotice("");
    setError("");
    start(async () => {
      const found = await findInventoryBarcode(cleaned);
      if (found) {
        setSelected(found);
        setUnknownCode("");
      } else {
        setSelected(null);
        setUnknownCode(cleaned);
        if (canManage) {
          setEditing(null);
          setAddOpen(true);
        }
      }
    });
  }

  function pick(item: InventoryRow, k: "received" | "used" | "waste") {
    setSelected({ id: item.id, name: item.name, unit: item.unit, onHand: item.onHand, parLevel: item.parLevel, unitCost: item.unitCost, category: item.category });
    setKind(k);
    setTab("stock");
    setTimeout(() => actionPanel.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  function onMove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run(() => moveInventory({ ...data, itemId: selected.id, kind }), () => {
      form.reset();
      setSelected(null);
      setCode("");
      scanInput.current?.focus();
    });
  }

  function onSaveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    run(() => saveInventoryItem({ ...data, id: editing?.id }), () => {
      form.reset();
      setEditing(null);
      setAddOpen(false);
      setUnknownCode("");
      setCode("");
    });
  }

  const reorder = useMemo(() => {
    const groups = new Map<string, InventoryRow[]>();
    for (const item of lowItems) {
      const key = item.supplier || "No supplier set";
      groups.set(key, [...(groups.get(key) ?? []), item]);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [lowItems]);

  return (
    <section className="admin-events-page admin-menu-page admin-inventory-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Team</p>
          <h1>Inventory</h1>
          <p>Scan a barcode or pick an item to record what came in, what was used and what was thrown away. Count once a week. Anything below its minimum goes on the reorder list.</p>
        </div>
      </header>

      {notice && (
        <p aria-live="polite" className="admin-event-notice">
          {notice}
          <button aria-label="Dismiss" onClick={() => setNotice("")} type="button">×</button>
        </p>
      )}
      {error && <p className="admin-event-error" role="alert">{error}</p>}

      <div className="rewards-stats inv-stats">
        <article><span>Items</span><strong>{items.length}</strong><small>{INVENTORY_CATEGORIES.filter((c) => items.some((i) => i.category === c)).join(" · ") || "None yet"}</small></article>
        <article><span>Stock value</span><strong>{money(stockValue)}</strong><small>On hand × cost</small></article>
        <article className={lowItems.length ? "is-alert" : ""}><span>Below minimum</span><strong>{lowItems.length}</strong><small>On the reorder list</small></article>
        <article className={useBySoon.length ? "is-alert" : ""}><span>Use by in 2 days</span><strong>{useBySoon.length}</strong><small>Kitchen has a task for each</small></article>
        <article><span>Last weekly count</span><strong>{lastCount ? money(lastCount.usageCost) : "—"}</strong><small>{lastCount ? `Used, counted ${lastCount.at}${lastCount.sales ? ` · ${((lastCount.usageCost / lastCount.sales) * 100).toFixed(1)}% of sales` : ""}` : "No count yet"}</small></article>
      </div>

      <nav className="inv-tabs" aria-label="Inventory views">
        {(["stock", "count", "reorder", "history"] as const).map((t) => (
          <button aria-pressed={tab === t} className={tab === t ? "is-active" : ""} key={t} onClick={() => setTab(t)} type="button">
            {t === "stock" ? "Stock" : t === "count" ? "Weekly count" : t === "reorder" ? `Reorder (${lowItems.length})` : "History"}
          </button>
        ))}
      </nav>

      {tab === "stock" && (
        <>
          <div className="inv-top">
            <section className="admin-bookings-panel inv-scan" aria-labelledby="inv-scan-title">
              <h2 id="inv-scan-title">Scan or find</h2>
              <p>Scan with a handheld scanner (it types the code here), use the camera, or type the barcode.</p>
              <form onSubmit={(e) => { e.preventDefault(); lookup(code); }} className="inv-scan-row">
                <input aria-label="Barcode" autoComplete="off" autoFocus inputMode="numeric" onChange={(e) => setCode(e.target.value)} placeholder="Scan or type a barcode" ref={scanInput} value={code} />
                <button className="button button-dark" disabled={pending || !code.trim()} type="submit">Find</button>
                {canCamera && <button className="button" onClick={() => setCamera(true)} type="button">Scan with camera</button>}
              </form>
              {camera && <CameraScanner onClose={() => setCamera(false)} onCode={(value) => { setCamera(false); lookup(value); }} />}
              {unknownCode && (
                <p className="inv-unknown">
                  Barcode {unknownCode} is not on the list yet.{canManage ? " Fill in the item below to add it." : " Ask a manager to add it."}
                </p>
              )}
            </section>

            <div className="admin-bookings-panel inv-action" ref={actionPanel}>
              {selected ? (
                <>
                  <h2>{selected.name}</h2>
                  <p>{qty(selected.onHand)} {selected.unit} on hand · minimum {qty(selected.parLevel)} · {money(selected.unitCost)} per {selected.unit}</p>
                  {canManage ? (
                    <form onSubmit={onMove} className="inv-move">
                      <div className="inv-kinds" role="radiogroup" aria-label="What happened">
                        {(["received", "used", "waste"] as const).map((k) => (
                          <button aria-checked={kind === k} className={kind === k ? "is-active" : ""} key={k} onClick={() => setKind(k)} role="radio" type="button">
                            {k === "received" ? "Received" : k === "used" ? "Used" : "Waste"}
                          </button>
                        ))}
                      </div>
                      <label>How many ({selected.unit})<input autoFocus inputMode="decimal" name="quantity" required /></label>
                      {kind === "received" && (
                        <>
                          <label>Cost per {selected.unit} ($)<input defaultValue={selected.unitCost || ""} inputMode="decimal" name="unitCost" /></label>
                          <label>Use-by date (optional)<input name="useBy" type="date" /></label>
                        </>
                      )}
                      <label>Note (optional)<input maxLength={300} name="note" placeholder={kind === "waste" ? "Spoiled, dropped, expired…" : kind === "received" ? "Invoice number, supplier…" : ""} /></label>
                      <div className="inv-move-actions">
                        <button className="button button-dark" disabled={pending} type="submit">Save</button>
                        <button className="button" onClick={() => setSelected(null)} type="button">Cancel</button>
                      </div>
                    </form>
                  ) : (
                    <p>You can see stock. A manager or the kitchen records changes.</p>
                  )}
                </>
              ) : (
                <p>Scan a barcode, or press Received or Used next to an item in the list.</p>
              )}
            </div>
          </div>

          {useBySoon.length > 0 && (
            <section className="admin-bookings-panel inv-useby">
              <h2>Use by in the next 2 days</h2>
              <ul>
                {useBySoon.map((u) => <li key={u.id}><strong>{u.item}</strong> · {qty(u.quantity)} {u.unit} received · use by {u.useBy}</li>)}
              </ul>
            </section>
          )}

          {canManage && (
            <details className="admin-bookings-panel rewards-give inv-add" onToggle={(e) => setAddOpen((e.target as HTMLDetailsElement).open)} open={addOpen}>
              <summary>{editing ? `Edit ${editing.name}` : "Add an item"}</summary>
              <form className="rewards-form" key={editing?.id ?? unknownCode ?? "new"} onSubmit={onSaveItem}>
                <div className="rewards-row">
                  <label>Item name<input defaultValue={editing?.name} maxLength={120} name="name" required placeholder="Chicken thighs, Tito's 1L…" /></label>
                  <label>Barcode (scan into this box, optional)<input defaultValue={editing?.barcode ?? unknownCode} name="barcode" placeholder="0012345678905" /></label>
                </div>
                <div className="rewards-row">
                  <label>Category<select defaultValue={editing?.category ?? "Food"} name="category">{INVENTORY_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
                  <label>Unit<select defaultValue={editing?.unit ?? "each"} name="unit">{INVENTORY_UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
                  <label>Stored in<select defaultValue={editing?.storage ?? ""} name="storage"><option value="">—</option>{INVENTORY_STORAGE.map((s) => <option key={s}>{s}</option>)}</select></label>
                </div>
                <div className="rewards-row">
                  <label>Supplier<input defaultValue={editing?.supplier ?? ""} maxLength={120} name="supplier" /></label>
                  <label>Minimum to keep<input defaultValue={editing?.parLevel ?? ""} inputMode="decimal" name="parLevel" /></label>
                  <label>Cost per unit ($)<input defaultValue={editing?.unitCost ?? ""} inputMode="decimal" name="unitCost" /></label>
                  {!editing && <label>On hand now<input inputMode="decimal" name="onHand" /></label>}
                </div>
                <div className="inv-move-actions">
                  <button className="button button-dark" disabled={pending} type="submit">{editing ? "Save item" : "Add item"}</button>
                  {editing && <button className="button" onClick={() => { setEditing(null); setAddOpen(false); }} type="button">Cancel</button>}
                </div>
              </form>
            </details>
          )}

          <section className="admin-bookings-panel inv-list">
            <div className="inv-filter">
              <input aria-label="Search items" onChange={(e) => setSearch(e.target.value)} placeholder="Search name, barcode or supplier" value={search} />
              <select aria-label="Category" onChange={(e) => setCategory(e.target.value)} value={category}>
                <option>All</option>
                {INVENTORY_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="admin-event-category-table-wrap">
              <table className="admin-event-category-table">
                <thead><tr><th>Item</th><th>Category</th><th>On hand</th><th>Minimum</th><th>Cost</th><th>Value</th><th /></tr></thead>
                <tbody>
                  {shown.map((item) => (
                    <tr key={item.id} className={item.onHand < item.parLevel ? "is-low" : ""}>
                      <td><strong>{item.name}</strong><br /><small>{[item.barcode, item.storage, item.supplier].filter(Boolean).join(" · ") || "—"}</small></td>
                      <td>{item.category}</td>
                      <td>{qty(item.onHand)} {item.unit}{item.onHand < item.parLevel && <span className="tonight-badge inv-low">Low</span>}</td>
                      <td>{qty(item.parLevel)}</td>
                      <td>{money(item.unitCost)}</td>
                      <td>{money(item.onHand * item.unitCost)}</td>
                      <td>
                        {canManage && (
                          <div className="admin-event-row-actions">
                            <button disabled={pending} onClick={() => pick(item, "received")} type="button">Received</button>
                            <button disabled={pending} onClick={() => pick(item, "used")} type="button">Used</button>
                            <button disabled={pending} onClick={() => { setEditing(item); setAddOpen(true); }} type="button">Edit</button>
                            <button disabled={pending} onClick={() => { if (window.confirm(`Remove ${item.name} from the list? Its history is kept.`)) run(() => archiveInventoryItem({ id: item.id })); }} type="button">Remove</button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {!shown.length && <tr><td className="admin-event-empty" colSpan={7}>{items.length ? "No items match." : "No items yet. Scan a barcode or add the first item above."}</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {tab === "count" && (
        <section className="admin-bookings-panel inv-count">
          <h2>Weekly count</h2>
          <p>Count what is on the shelves and type it in. Leave an item blank to skip it. The system works out what was used since the last count and what it cost.</p>
          {canManage ? (
            <form onSubmit={(e) => { e.preventDefault(); run(() => saveInventoryCount({ sales, counts: Object.entries(counts).map(([itemId, counted]) => ({ itemId, counted })) }), () => { setCounts({}); setSales(""); }); }}>
              <div className="admin-event-category-table-wrap">
                <table className="admin-event-category-table">
                  <thead><tr><th>Item</th><th>Stored in</th><th>System says</th><th>Counted</th></tr></thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{item.name}</strong></td>
                        <td>{item.storage ?? "—"}</td>
                        <td>{qty(item.onHand)} {item.unit}</td>
                        <td><input aria-label={`Counted ${item.name}`} className="inv-count-input" inputMode="decimal" onChange={(e) => setCounts((c) => ({ ...c, [item.id]: e.target.value }))} value={counts[item.id] ?? ""} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rewards-row inv-count-foot">
                <label>Food and drink sales since the last count ($, optional until the POS is connected)<input inputMode="decimal" onChange={(e) => setSales(e.target.value)} value={sales} /></label>
                <button className="button button-dark" disabled={pending || !Object.values(counts).some((v) => v.trim())} type="submit">Save count</button>
              </div>
            </form>
          ) : (
            <p>A manager or the kitchen does the count.</p>
          )}
        </section>
      )}

      {tab === "reorder" && (
        <section className="admin-bookings-panel inv-reorder">
          <div className="inv-reorder-head">
            <h2>Reorder list</h2>
            <button className="button" onClick={() => window.print()} type="button">Print</button>
          </div>
          <p>Everything below its minimum, grouped by supplier. Order brings each item back up to its minimum.</p>
          {reorder.length ? reorder.map(([supplier, list]) => (
            <div className="inv-supplier" key={supplier}>
              <h3>{supplier}</h3>
              <table className="admin-event-category-table">
                <thead><tr><th>Item</th><th>On hand</th><th>Minimum</th><th>Order</th><th>About</th></tr></thead>
                <tbody>
                  {list.map((item) => {
                    const need = Math.max(0, item.parLevel - item.onHand);
                    return <tr key={item.id}><td>{item.name}</td><td>{qty(item.onHand)} {item.unit}</td><td>{qty(item.parLevel)}</td><td><strong>{qty(Math.ceil(need * 100) / 100)} {item.unit}</strong></td><td>{money(need * item.unitCost)}</td></tr>;
                  })}
                </tbody>
              </table>
            </div>
          )) : <p className="admin-event-empty">Nothing is below its minimum.</p>}
        </section>
      )}

      {tab === "history" && (
        <section className="admin-bookings-panel inv-history">
          <h2>History</h2>
          <div className="admin-event-category-table-wrap">
            <table className="admin-event-category-table">
              <thead><tr><th>When</th><th>Item</th><th>What</th><th>Change</th><th>On hand after</th><th>By</th><th>Note</th></tr></thead>
              <tbody>
                {history.map((m) => (
                  <tr key={m.id}>
                    <td>{m.at}</td>
                    <td>{m.item}</td>
                    <td>{KIND_LABEL[m.kind] ?? m.kind}</td>
                    <td>{m.quantity > 0 ? "+" : ""}{qty(m.quantity)} {m.unit}</td>
                    <td>{qty(m.onHandAfter)}</td>
                    <td>{m.by ?? "—"}</td>
                    <td>{[m.note, m.useBy ? `use by ${m.useBy}` : null].filter(Boolean).join(" · ") || "—"}</td>
                  </tr>
                ))}
                {!history.length && <tr><td className="admin-event-empty" colSpan={7}>Nothing recorded yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </section>
  );
}

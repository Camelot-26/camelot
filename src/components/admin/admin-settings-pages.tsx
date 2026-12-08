"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveReservationSettings, saveVenueInformation } from "@/app/(admin)/admin/settings/actions";

export function AdminReservationSettings({ settings }: { settings: { reservationsEnabled: boolean; bookingLeadTimeHours: number; bookingWindowDays: number; maxPartySize: number; defaultDurationMinutes: number } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await saveReservationSettings({
        reservationsEnabled: form.get("reservationsEnabled") === "on",
        bookingLeadTimeHours: Number(form.get("bookingLeadTimeHours")),
        bookingWindowDays: Number(form.get("bookingWindowDays")),
        maxPartySize: Number(form.get("maxPartySize")),
        defaultDurationMinutes: Number(form.get("defaultDurationMinutes")),
      });
      if (!result.success) setError(result.message);
      else {
        setNotice("Reservation settings saved.");
        router.refresh();
      }
    } catch (actionError) {
      console.error("Could not save reservation settings.", actionError);
      setError("Reservation settings could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-events-page">
      <header className="admin-events-header"><div><p className="eyebrow">Settings / Reservations</p><h1>Reservation settings</h1><p>Configure booking availability and limits.</p></div></header>
      {notice && <p className="admin-event-notice" aria-live="polite">{notice}</p>}
      {error && <p className="admin-event-error" role="alert">{error}</p>}
      <section className="admin-bookings-panel">
        <form className="admin-event-category-form" onSubmit={submit}>
          <label><input name="reservationsEnabled" type="checkbox" defaultChecked={settings.reservationsEnabled} /> Reservations enabled</label>
          <label>Minimum lead time (hours)<input name="bookingLeadTimeHours" type="number" min="0" max="168" defaultValue={settings.bookingLeadTimeHours} required /></label>
          <label>Booking window (days)<input name="bookingWindowDays" type="number" min="1" max="365" defaultValue={settings.bookingWindowDays} required /></label>
          <label>Maximum party size<input name="maxPartySize" type="number" min="1" max="100" defaultValue={settings.maxPartySize} required /></label>
          <label>Default reservation duration (minutes)<input name="defaultDurationMinutes" type="number" min="15" max="1440" defaultValue={settings.defaultDurationMinutes} required /></label>
          <div className="admin-event-modal-actions"><button className="button button-dark" disabled={busy} type="submit">{busy ? "Saving…" : "Save settings"}</button></div>
        </form>
      </section>
    </section>
  );
}

export function AdminVenueInformation({ venue }: { venue: { name: string; address: string; phone: string | null; email: string | null; description: string; openingHours: string } }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const result = await saveVenueInformation({
        name: String(form.get("name") ?? ""),
        address: String(form.get("address") ?? ""),
        phone: String(form.get("phone") ?? ""),
        email: String(form.get("email") ?? ""),
        description: String(form.get("description") ?? ""),
        openingHours: String(form.get("openingHours") ?? ""),
      });
      if (!result.success) setError(result.message);
      else {
        setNotice("Venue information saved.");
        router.refresh();
      }
    } catch (actionError) {
      console.error("Could not save venue information.", actionError);
      setError("Venue information could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-events-page">
      <header className="admin-events-header"><div><p className="eyebrow">Settings / Venue</p><h1>Venue information</h1><p>Maintain public venue contact and location details.</p></div></header>
      {notice && <p className="admin-event-notice" aria-live="polite">{notice}</p>}
      {error && <p className="admin-event-error" role="alert">{error}</p>}
      <section className="admin-bookings-panel">
        <form className="admin-event-category-form" onSubmit={submit}>
          <label>Venue name<input name="name" defaultValue={venue.name} required maxLength={120} /></label>
          <label>Address<textarea name="address" defaultValue={venue.address} required maxLength={500} /></label>
          <label>Phone<input name="phone" defaultValue={venue.phone ?? ""} maxLength={40} /></label>
          <label>Email<input name="email" type="email" defaultValue={venue.email ?? ""} maxLength={180} /></label>
          <label>Description<textarea name="description" defaultValue={venue.description} maxLength={5000} /></label>
          <label>Opening hours<textarea name="openingHours" defaultValue={venue.openingHours} maxLength={2000} /></label>
          <div className="admin-event-modal-actions"><button className="button button-dark" disabled={busy} type="submit">{busy ? "Saving…" : "Save venue"}</button></div>
        </form>
      </section>
    </section>
  );
}

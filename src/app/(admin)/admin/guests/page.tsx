import { levelName } from "@/lib/levels";
import Link from "next/link";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { adminCan } from "@/lib/authorization";
import { filterGuests, getGuestDirectory, GUEST_FILTERS, showPhone, type GuestFilter } from "@/lib/guest-directory";
import { venueToday } from "@/lib/tonight";
import { formatCardCode } from "@/lib/visits";

export const instant = false;

type Search = Promise<{ f?: string; q?: string }>;

export default function AdminGuestsPage({ searchParams }: { searchParams: Search }) {
  return (
    <AdminPermissionBoundary permission="guests.view">
      <GuestsContent searchParams={searchParams} />
    </AdminPermissionBoundary>
  );
}

async function GuestsContent({ searchParams }: { searchParams: Search }) {
  const params = await searchParams;
  const filter = (GUEST_FILTERS.some((item) => item.key === params.f) ? params.f : "all") as GuestFilter;
  const query = (params.q ?? "").slice(0, 100);
  const [fullPhone, canExport] = await adminCan("guests.manage", "guestExport.view");
  const month = venueToday().month;
  const all = await getGuestDirectory();
  const rows = filterGuests(all, filter, query, month);
  const count = (key: GuestFilter) => filterGuests(all, key, "", month).length;
  const exportHref = `/api/admin/guests/export?f=${filter}${query ? `&q=${encodeURIComponent(query)}` : ""}`;

  return (
    <section className="admin-events-page admin-tasks-page admin-guests-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Guests</p>
          <h1>Guests</h1>
          <p>One list of everyone: Opening List, subscribers, gift cards, bookings and guest accounts, matched by mobile number and email.</p>
        </div>
      </header>

      <div className="tasks-summary scorecard-grid">
        <article><span>Guests</span><strong>{all.length}</strong></article>
        <article><span>On the Opening List</span><strong>{count("opening")}</strong></article>
        <article><span>Email opt-in</span><strong>{count("email")}</strong></article>
        <article><span>Text opt-in</span><strong>{count("sms")}</strong></article>
        <article><span>With an account</span><strong>{count("account")}</strong></article>
      </div>

      <nav aria-label="Filter" className="tasks-roles">
        {GUEST_FILTERS.map((item) => (
          <Link className={item.key === filter ? "active" : ""} href={`/admin/guests?f=${item.key}${query ? `&q=${encodeURIComponent(query)}` : ""}`} key={item.key}>{item.label}</Link>
        ))}
      </nav>

      <div className="admin-bookings-panel">
        <form className="guests-search" action="/admin/guests">
          <input name="f" type="hidden" value={filter} />
          <input aria-label="Search guests" defaultValue={query} name="q" placeholder="Search name, email, card number or last 4 digits" />
          <button className="button button-dark" type="submit">Search</button>
          {canExport ? <a className="button" href={exportHref}>Export {rows.length} as CSV</a> : <span className="guests-note">Export: Owner and GM only</span>}
        </form>
        <table className="admin-tonight-table guests-table">
          <thead><tr><th>Guest</th><th>Card</th><th>Mobile</th><th>Came from</th><th>Visits</th><th>Special day</th><th>Consent</th></tr></thead>
          <tbody>
            {rows.slice(0, 300).map((guest) => (
              <tr key={guest.key}>
                <td><strong>{guest.name}</strong>{fullPhone && guest.email ? <><br /><small>{guest.email}</small></> : null}</td>
                <td>{guest.cardCode ? formatCardCode(guest.cardCode) : "—"}{guest.level !== "KNIGHT" && <span className={`tonight-badge is-${guest.level.toLowerCase()}`}>{levelName(guest.level)}</span>}</td>
                <td>{showPhone(guest.phone, fullPhone)}</td>
                <td>{guest.sources.join(", ")}</td>
                <td>{guest.visits}</td>
                <td>{guest.specialDay ?? "—"}</td>
                <td>{[guest.emailOptIn ? "Email" : null, guest.smsOptIn ? "Text" : null].filter(Boolean).join(", ") || "None"}</td>
              </tr>
            ))}
            {!rows.length && <tr><td className="admin-tonight-empty" colSpan={7}>No guests match.</td></tr>}
          </tbody>
        </table>
        {rows.length > 300 && <p className="guests-note">Showing the newest 300 of {rows.length}. Search to narrow it down.</p>}
        {!fullPhone && <p className="guests-note">Your role sees the last 4 digits of mobile numbers only.</p>}
      </div>
    </section>
  );
}

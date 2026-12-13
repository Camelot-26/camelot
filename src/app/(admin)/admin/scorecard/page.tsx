import Link from "next/link";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { getScorecard } from "@/lib/scorecard";

export const instant = false;

const PERIODS = [7, 30, 90] as const;
const money = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const pct = (value: number | null) => (value === null ? "—" : `${value}%`);

export default function AdminScorecardPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  return (
    <AdminPermissionBoundary permission="scorecard.view">
      <ScorecardContent searchParams={searchParams} />
    </AdminPermissionBoundary>
  );
}

function Tile({ label, value, note, alert }: { label: string; value: string | number; note?: string; alert?: boolean }) {
  return (
    <article className={alert ? "is-alert" : ""}>
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </article>
  );
}

async function ScorecardContent({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const requested = Number((await searchParams).days);
  const days = (PERIODS as readonly number[]).includes(requested) ? requested : 7;
  const card = await getScorecard(days);

  return (
    <section className="admin-events-page admin-tasks-page admin-scorecard-page">
      <header className="admin-events-header">
        <div>
          <p className="eyebrow">Management</p>
          <h1>Scorecard</h1>
          <p>Last {days} days. Every number comes from records in the system.</p>
        </div>
        <nav className="tasks-roles" aria-label="Period">
          {PERIODS.map((period) => (
            <Link className={period === days ? "active" : ""} href={`/admin/scorecard?days=${period}`} key={period}>{period} days</Link>
          ))}
        </nav>
      </header>

      <h2 className="scorecard-heading">Guests coming back</h2>
      <div className="tasks-summary scorecard-grid">
        {card.offers.map((offer) => (
          <Tile key={offer.kind} label={offer.label} value={pct(offer.returnRate)} note={`${offer.redeemed} of ${offer.issued} offers`} />
        ))}
        <Tile label="Regulars (3+ visits)" value={card.guests.regulars} note={`of ${card.guests.totalGuests} guests`} />
        <Tile label="New guests" value={card.guests.newGuests} note={`${card.guests.foundingSignups} from the Opening List`} />
      </div>

      <h2 className="scorecard-heading">What it cost</h2>
      <div className="tasks-summary scorecard-grid">
        <Tile label="Offers used" value={money(card.cost.rewards)} />
        <Tile label="Comps" value={money(card.cost.comps)} note={`${card.cost.compCount} comps`} />
        <Tile label="Cost per regular" value={card.cost.perRegular === null ? "—" : money(card.cost.perRegular)} note="Offers plus comps, divided by regulars" />
        <Tile label="Member bills entered" value={money(card.spend.total)} note={card.spend.perVisit === null ? "No bills yet" : `${card.spend.bills} bills · ${money(card.spend.perVisit)} average`} />
      </div>
      {card.cost.compsByReason.length > 0 && (
        <table className="admin-tonight-table scorecard-table">
          <thead><tr><th>Comp reason</th><th>Count</th><th>Amount</th></tr></thead>
          <tbody>{card.cost.compsByReason.map((row) => <tr key={row.reason}><td>{row.reason}</td><td>{row.count}</td><td>{money(row.amount)}</td></tr>)}</tbody>
        </table>
      )}

      <h2 className="scorecard-heading">Offers given by staff</h2>
      <table className="admin-tonight-table scorecard-table">
        <thead><tr><th>Staff</th><th>Offers given</th><th>Used</th><th>Use rate</th></tr></thead>
        <tbody>
          {card.managers.map((row) => <tr key={row.name}><td>{row.name}</td><td>{row.issued}</td><td>{row.redeemed}</td><td>{pct(row.returnRate)}</td></tr>)}
          {!card.managers.length && <tr><td colSpan={4} className="admin-tonight-empty">No offers given by staff in this period.</td></tr>}
        </tbody>
      </table>

      <h2 className="scorecard-heading">Team and tasks</h2>
      <div className="tasks-summary scorecard-grid">
        <Tile label="Tasks done on time" value={pct(card.tasks.onTimeRate)} note={`${card.tasks.done} tasks done`} />
        <Tile label="Checklists completed" value={pct(card.tasks.checklistRate)} />
        <Tile label="Overdue right now" value={card.tasks.overdueNow} alert={card.tasks.overdueNow > 0} />
      </div>
      <table className="admin-tonight-table scorecard-table">
        <thead><tr><th>Role</th><th>Done</th><th>Still open</th><th>Completion</th></tr></thead>
        <tbody>
          {card.tasks.byRole.map((row) => <tr key={row.role}><td>{row.role}</td><td>{row.done}</td><td>{row.open}</td><td>{pct(row.rate)}</td></tr>)}
          {!card.tasks.byRole.length && <tr><td colSpan={4} className="admin-tonight-empty">No tasks in this period.</td></tr>}
        </tbody>
      </table>

      <h2 className="scorecard-heading">Food safety</h2>
      <div className="tasks-summary scorecard-grid">
        <Tile label="Deliveries recorded" value={card.safety.deliveries} note={`${card.safety.deliveriesRejected} rejected or partly rejected`} />
        <Tile label="Temperature readings" value={card.safety.temps} />
        <Tile label="Out of range" value={card.safety.tempsOut} alert={card.safety.tempsOut > 0} />
      </div>

      <h2 className="scorecard-heading">Guests and shows</h2>
      <div className="tasks-summary scorecard-grid">
        <Tile label="Average rating" value={card.feedback.average === null ? "—" : `${card.feedback.average.toFixed(1)} ★`} note={`${card.feedback.count} responses`} />
        <Tile label="Unhappy guests called back" value={`${card.feedback.lowHandled} of ${card.feedback.low}`} alert={card.feedback.lowHandled < card.feedback.low} />
        <Tile label="Show seats requested" value={card.shows.seats} note={`${card.shows.requests} requests · ${pct(card.shows.memberShare)} by members · ${card.shows.upcoming} upcoming shows`} />
        <Tile label="Bookings made" value={card.bookings.count} note={`${card.bookings.covers} guests · ${card.bookings.noShows} no-shows`} />
      </div>
    </section>
  );
}

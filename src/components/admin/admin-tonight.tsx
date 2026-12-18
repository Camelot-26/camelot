import { levelName } from "@/lib/levels";
import Link from "next/link";
import { formatPhone, MONTH_NAMES } from "@/lib/rewards";
import { TonightCheckIn } from "@/components/admin/tonight-check-in";
import type { TonightData } from "@/lib/tonight";

const rewardMoney = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
function shortDate(value: Date) {
  return value.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" });
}

export function AdminTonight({ data, fullPhone = true }: { data: TonightData; fullPhone?: boolean }) {
  const monthName = MONTH_NAMES.at(data.today.month - 1) ?? "";
  const todayLabel = new Date(`${data.today.iso}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const metrics = [
    { label: "Bookings today", value: data.tonight.length, detail: `${data.covers} guests`, href: "/admin/bookings" },
    { label: "First-time guests", value: data.firstTimers, detail: "Manager visits every table", href: "/admin/guests" },
    { label: "Offers expiring", value: data.expiringCards.length, detail: "In the next 3 days", href: "/admin/rewards" },
    { label: "Follow-ups due", value: data.followUps.length, detail: `${data.newEnquiries} new enquiries`, href: "/admin/enquiries" },
    { label: "Overdue tasks", value: data.overdueTasks, detail: "Across all roles", href: "/admin/tasks" },
    { label: "Unhappy guests", value: data.unhappyGuests, detail: "Callback within 24 hours", href: "/admin/feedback" },
  ];

  return (
    <section className="admin-tonight" aria-labelledby="tonight-title">
      <div className="admin-dashboard-welcome">
        <div>
          <p className="eyebrow">Today · {todayLabel}</p>
          <h1 id="tonight-title">Tonight</h1>
          <p>Who is coming, who to greet, and what needs doing today.</p>
        </div>
        <Link className="button button-dark admin-dashboard-primary" href="/admin/check-in">
          Check in a guest <span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className="admin-metrics" aria-label="Today at a glance">
        {metrics.map((metric, index) => (
          <article className={`admin-metric${(metric.label === "Overdue tasks" || metric.label === "Unhappy guests") && metric.value > 0 ? " is-alert" : ""}`} key={metric.label}>
            <div className="admin-metric-top">
              <span>{metric.href ? <Link href={metric.href}>{metric.label} →</Link> : metric.label}</span>
              <span className="admin-metric-index">0{index + 1}</span>
            </div>
            <strong>{metric.value}</strong>
            <small>{metric.detail}</small>
          </article>
        ))}
      </div>

      <section className="tonight-rewards" aria-labelledby="tonight-rewards-title">
        <div className="admin-panel-heading">
          <div>
            <p className="eyebrow">Camelot Rewards</p>
            <h2 id="tonight-rewards-title">Rewards today</h2>
          </div>
          <Link href="/admin/rewards">Rewards <span aria-hidden="true">→</span></Link>
        </div>
        <div className="tonight-rewards-row">
          <div><strong>{data.rewards.checkedIn}</strong><span>Guests checked in</span><small>{rewardMoney(data.rewards.billsTotal)} in bills</small></div>
          <div><strong>{data.rewards.newMembers}</strong><span>New members</span><small>Last 7 days</small></div>
          <div><strong>{data.rewards.offersUsed}</strong><span>Offers used today</span><small>Cost {rewardMoney(data.rewards.offersCost)}</small></div>
          <div><strong>{data.rewards.topGuests.length}</strong><span>Champions and Pendragons tonight</span><small>{data.rewards.topGuests.length ? data.rewards.topGuests.map((g) => `${g.name} (${levelName(g.level)}, ${g.time}${g.offersReady ? `, ${g.offersReady} offer${g.offersReady === 1 ? "" : "s"} ready` : ""})`).join(" · ") : "None booked"}</small></div>
        </div>
      </section>

      <div className="admin-tonight-grid">
        <section className="admin-dashboard-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow">Reservations</p>
              <h2>Today&apos;s bookings</h2>
            </div>
            <Link href="/admin/bookings">All bookings <span aria-hidden="true">→</span></Link>
          </div>
          {data.tonight.length ? (
            <table className="admin-tonight-table">
              <thead>
                <tr><th>Time</th><th>Guest</th><th>Party</th><th>Visit</th><th>Note</th><th>Arrival</th></tr>
              </thead>
              <tbody>
                {data.tonight.map((booking) => (
                  <tr key={booking.id} className={booking.firstVisit ? "is-first" : ""}>
                    <td>{booking.time}</td>
                    <td><strong>{booking.name}</strong>{booking.status === "PENDING" && <small> · not confirmed</small>}</td>
                    <td>{booking.partySize}</td>
                    <td><span className={`tonight-badge${booking.firstVisit ? " is-first" : ""}`}>{booking.visitLabel}</span>{booking.level && booking.level !== "KNIGHT" && <span className={`tonight-badge is-${booking.level.toLowerCase()}`}>{levelName(booking.level)}</span>}</td>
                    <td>{[booking.occasion, booking.celebration, booking.notes].filter(Boolean).join(" · ") || "—"}</td>
                    <td>{booking.phone ? <TonightCheckIn checkedIn={booking.checkedIn} name={booking.name} phone={booking.phone} /> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="admin-tonight-empty">No bookings for today.</p>
          )}
        </section>

        <section className="admin-dashboard-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow">{monthName}</p>
              <h2>Birthdays and anniversaries</h2>
            </div>
          </div>
          {data.occasions.length ? (
            <ul className="admin-tonight-list">
              {data.occasions.slice(0, 12).map((item) => (
                <li key={item.id}>
                  <span className="tonight-day">{monthName.slice(0, 3)} {item.day}</span>
                  <span><strong>{item.name}</strong> · {item.kind}<small>{fullPhone ? formatPhone(item.phone) : `••• •••-${item.phone.slice(-4)}`} · {item.visits} {item.visits === 1 ? "visit" : "visits"}</small></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-tonight-empty">No birthdays or anniversaries this month.</p>
          )}
        </section>

        <section className="admin-dashboard-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="eyebrow">Enquiries</p>
              <h2>Follow-ups due</h2>
            </div>
            <Link href="/admin/enquiries">Enquiries <span aria-hidden="true">→</span></Link>
          </div>
          {data.followUps.length ? (
            <ul className="admin-tonight-list">
              {data.followUps.map((enquiry) => (
                <li key={enquiry.id}>
                  <span className="tonight-day">{enquiry.nextFollowUpAt ? shortDate(enquiry.nextFollowUpAt) : ""}</span>
                  <span><strong>{enquiry.customerName}</strong> · {enquiry.subject}<small>{enquiry.enquiryNumber}</small></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-tonight-empty">No follow-ups due.</p>
          )}
        </section>
      </div>
    </section>
  );
}

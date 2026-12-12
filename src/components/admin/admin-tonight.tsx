import Link from "next/link";
import { formatPhone, MONTH_NAMES } from "@/lib/rewards";
import type { TonightData } from "@/lib/tonight";

function shortDate(value: Date) {
  return value.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Los_Angeles" });
}

export function AdminTonight({ data }: { data: TonightData }) {
  const monthName = MONTH_NAMES.at(data.today.month - 1) ?? "";
  const todayLabel = new Date(`${data.today.iso}T12:00:00Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  const metrics = [
    { label: "Bookings today", value: data.tonight.length, detail: `${data.covers} guests` },
    { label: "First-time guests", value: data.firstTimers, detail: "Manager visits every table" },
    { label: "Gifts expiring", value: data.expiringCards.length, detail: "In the next 3 days" },
    { label: "Follow-ups due", value: data.followUps.length, detail: `${data.newEnquiries} new enquiries` },
    { label: "Overdue tasks", value: data.overdueTasks, detail: "Across all roles", href: "/admin/tasks" },
  ];

  return (
    <section className="admin-tonight" aria-labelledby="tonight-title">
      <div className="admin-dashboard-welcome">
        <div>
          <p className="eyebrow">Today · {todayLabel}</p>
          <h1 id="tonight-title">Tonight</h1>
          <p>Who is coming, who to greet, and what needs doing today.</p>
        </div>
        <Link className="button button-dark admin-dashboard-primary" href="/admin/rewards">
          Log or redeem a gift <span aria-hidden="true">→</span>
        </Link>
      </div>

      <div className="admin-metrics" aria-label="Today at a glance">
        {metrics.map((metric, index) => (
          <article className={`admin-metric${metric.label === "Overdue tasks" && metric.value > 0 ? " is-alert" : ""}`} key={metric.label}>
            <div className="admin-metric-top">
              <span>{metric.label}</span>
              <span className="admin-metric-index">0{index + 1}</span>
            </div>
            <strong>{metric.value}</strong>
            <small>{metric.detail}</small>
          </article>
        ))}
      </div>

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
                <tr><th>Time</th><th>Guest</th><th>Party</th><th>Visit</th><th>Note</th></tr>
              </thead>
              <tbody>
                {data.tonight.map((booking) => (
                  <tr key={booking.id} className={booking.firstVisit ? "is-first" : ""}>
                    <td>{booking.time}</td>
                    <td><strong>{booking.name}</strong>{booking.status === "PENDING" && <small> · not confirmed</small>}</td>
                    <td>{booking.partySize}</td>
                    <td><span className={`tonight-badge${booking.firstVisit ? " is-first" : ""}`}>{booking.visitLabel}</span></td>
                    <td>{[booking.occasion, booking.celebration, booking.notes].filter(Boolean).join(" · ") || "—"}</td>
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
                  <span><strong>{item.name}</strong> · {item.kind}<small>{formatPhone(item.phone)} · {item.visits} {item.visits === 1 ? "visit" : "visits"}</small></span>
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
              <p className="eyebrow">Rewards</p>
              <h2>Gifts expiring soon</h2>
            </div>
            <Link href="/admin/rewards">Rewards <span aria-hidden="true">→</span></Link>
          </div>
          {data.expiringCards.length ? (
            <ul className="admin-tonight-list">
              {data.expiringCards.map((card) => (
                <li key={card.id}>
                  <span className="tonight-day">{shortDate(card.expiresAt)}</span>
                  <span><strong>{card.guest}</strong> · {card.offer}<small>{card.code}{card.phone ? ` · ${formatPhone(card.phone)}` : ""}</small></span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-tonight-empty">No gifts expire in the next 3 days.</p>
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

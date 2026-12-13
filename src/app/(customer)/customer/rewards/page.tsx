import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MyOccasionsForm } from "@/components/customer/my-occasions-form";
import { getCustomerBookingUser } from "@/lib/customer-booking";
import { getPrisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/rewards";
import { CHAMPION_VISITS, formatCardCode } from "@/lib/visits";
import { CHAMPION_POINTS, currentLevel, LEVELS, levelName, PENDRAGON_SPEND, REWARD_POINTS, yearProgress } from "@/lib/loyalty";
import { ReferralLink } from "@/components/customer/referral-link";
import { CamelotCard } from "@/components/rewards/camelot-card";
import { VENUE_TIME_ZONE } from "@/lib/tonight";

export default function CustomerRewardsPage() {
  return (
    <Suspense fallback={<div className="customer-dashboard"><p role="status">Loading your rewards…</p></div>}>
      <RewardsContent />
    </Suspense>
  );
}

function day(value: Date) {
  return value.toLocaleDateString("en-US", { timeZone: VENUE_TIME_ZONE, month: "long", day: "numeric", year: "numeric" });
}

async function RewardsContent() {
  const customer = await getCustomerBookingUser();
  if (!customer) redirect("/login?role=customer");
  const phone = normalizePhone(customer.phone ?? "");
  const prisma = getPrisma();
  if (phone) {
    // Every guest account with a mobile has a Camelot Rewards card.
    await prisma.guest.upsert({
      where: { phone },
      create: { id: randomUUID(), phone, name: customer.name, email: customer.email, source: "account" },
      update: {},
    });
  }
  const guest = phone
    ? await prisma.guest.findUnique({
        where: { phone },
        include: { cards: { where: { status: { in: ["ISSUED", "REDEEMED"] } }, orderBy: { issuedAt: "desc" }, take: 20 } },
      })
    : null;
  const progress = guest ? await yearProgress(prisma, guest.id) : { visits: 0, points: 0, spend: 0 };
  const history = guest
    ? await prisma.guestPoints.findMany({ where: { guestId: guest.id }, orderBy: { createdAt: "desc" }, take: 8 })
    : [];
  const qr = guest?.cardCode ? await QRCode.toString(guest.cardCode, { type: "svg", margin: 1, color: { dark: "#0c0909", light: "#ffffff" } }) : "";
  const requests = guest
    ? await prisma.seatRequest.findMany({ where: { guestId: guest.id }, include: { show: { select: { title: true, startsAt: true } } }, orderBy: { createdAt: "desc" }, take: 10 })
    : [];
  const now = new Date();
  const ready = guest?.cards.filter((card) => card.status === "ISSUED" && card.expiresAt > now) ?? [];
  const visits = guest?.visitCount ?? 0;
  const level = guest ? currentLevel(guest) : "KNIGHT";
  const name = levelName(level);
  const year = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric" }).format(now);
  const balance = guest?.pointsBalance ?? 0;
  const toReward = REWARD_POINTS - (balance % REWARD_POINTS);
  const championPct = Math.max(Math.min(1, progress.visits / CHAMPION_VISITS), Math.min(1, progress.points / CHAMPION_POINTS)) * 100;
  const pendragonPct = Math.min(1, progress.spend / PENDRAGON_SPEND) * 100;
  const site = (process.env.BETTER_AUTH_URL ?? "").replace(/\/$/, "");

  return (
    <div className="customer-dashboard customer-rewards">
      <section className="customer-rewards-head">
        <p className="eyebrow">Camelot Rewards</p>
        <h1>{level === "KNIGHT" ? (visits >= 3 ? "Welcome back." : "Your Camelot card") : `Welcome back, ${name}.`}</h1>
        <p>{visits === 0 ? "Show your card when you pay and every dollar earns points." : `You have visited ${visits} ${visits === 1 ? "time" : "times"}.`} {name}s earn {LEVELS[level].rate} {LEVELS[level].rate === 1 ? "point" : "points"} per $1.</p>
      </section>

      {guest?.cardCode && (
        <section className="customer-rewards-card customer-member-card">
          <CamelotCard
            footnote={level === "KNIGHT" ? `Member since ${guest.createdAt.getFullYear()}` : `${name} through ${guest.pendragonInvite ? "invitation" : guest.levelUntil?.getUTCFullYear() ?? ""}`}
            level={level}
            name={guest.name ?? customer.name}
            number={formatCardCode(guest.cardCode)}
            tier={name}
          />
          <div className="customer-card-scan">
            <p className="customer-points"><strong>{balance.toLocaleString("en-US")}</strong> points</p>
            <p className="customer-card-progress-label"><span>Next $20 reward</span><strong>{balance % REWARD_POINTS} of {REWARD_POINTS}</strong></p>
            <div className="customer-card-progress"><b style={{ width: `${((balance % REWARD_POINTS) / REWARD_POINTS) * 100}%` }} /></div>
            <p>{toReward} more points and a $20 reward lands in your account, for any bill of $75 or more.</p>
            {level === "KNIGHT" && (
              <>
                <p className="customer-card-progress-label"><span>Champion in {year}</span><strong>{Math.min(progress.visits, CHAMPION_VISITS)} of {CHAMPION_VISITS} visits · {Math.min(progress.points, CHAMPION_POINTS).toLocaleString("en-US")} of {CHAMPION_POINTS.toLocaleString("en-US")} points</strong></p>
                <div className="customer-card-progress"><b style={{ width: `${championPct}%` }} /></div>
              </>
            )}
            {level !== "PENDRAGON" && (
              <>
                <p className="customer-card-progress-label"><span>Pendragon in {year}</span><strong>${Math.round(progress.spend).toLocaleString("en-US")} of ${PENDRAGON_SPEND.toLocaleString("en-US")}</strong></p>
                <div className="customer-card-progress"><b style={{ width: `${pendragonPct}%` }} /></div>
              </>
            )}
            <div aria-label={`Card code ${formatCardCode(guest.cardCode)}`} className="customer-card-qr" dangerouslySetInnerHTML={{ __html: qr }} role="img" />
            <p>Show this when you pay.</p>
          </div>
        </section>
      )}

      {!phone && (
        <section className="customer-rewards-card">
          <h2>Add your mobile number</h2>
          <p>Your card and points are linked to your mobile number. Add it in your profile to see them here.</p>
          <Link className="customer-primary-link" href="/customer/profile">Go to My Profile</Link>
        </section>
      )}

      {phone && (
        <>
          <section className="customer-rewards-card">
            <h2>Ready to use</h2>
            {ready.length ? (
              <ul className="customer-rewards-list">
                {ready.map((card) => (
                  <li key={card.id}>
                    <strong>{card.offer}</strong>
                    <span>Code {card.code} · use by {day(card.expiresAt)}{card.minSpend ? ` · on a bill of $${Number(card.minSpend).toFixed(0)} or more` : ""}</span>
                    <Link href={`/reward/${card.code}`}>Show to your host</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Nothing waiting right now. Rewards and gifts appear here by themselves as you earn them.</p>
            )}
          </section>

          {history.length > 0 && (
            <section className="customer-rewards-card">
              <h2>Points history</h2>
              <ul className="customer-rewards-list">
                {history.map((row) => (
                  <li className="customer-points-row" key={row.id}>
                    <strong>{row.points > 0 ? `+${row.points}` : row.points} points</strong>
                    <span>{day(row.createdAt)} · {row.kind === "reward" ? "Turned into a $20 reward" : row.kind === "expired" ? "Expired" : row.kind === "referral" ? `Friend referral: ${row.note ?? ""}` : row.note}</span>
                  </li>
                ))}
              </ul>
              <p>Points expire 12 months after you earn them. We email you 30 days before.</p>
            </section>
          )}

          {guest?.cardCode && (
            <section className="customer-rewards-card">
              <h2>Bring a friend</h2>
              <p>Share your link. When a friend joins and pays their first bill, you get 250 points.</p>
              <ReferralLink url={`${site}/rewards?ref=${guest.cardCode}`} />
            </section>
          )}

          <section className="customer-rewards-card">
            <h2>Birthday and anniversary</h2>
            <p>Tell us your special days and a gift from the house arrives in your account that month.</p>
            <MyOccasionsForm
              birthMonth={guest?.birthMonth ?? null}
              birthDay={guest?.birthDay ?? null}
              anniversaryMonth={guest?.anniversaryMonth ?? null}
              anniversaryDay={guest?.anniversaryDay ?? null}
            />
          </section>

          {requests.length > 0 && (
            <section className="customer-rewards-card">
              <h2>My show requests</h2>
              <ul className="customer-rewards-list">
                {requests.map((request) => (
                  <li key={request.id}>
                    <strong>{request.show.title}</strong>
                    <span>{day(request.show.startsAt)} · {request.partySize} guests · {request.status === "CONFIRMED" ? "Confirmed" : request.status === "DECLINED" ? "Not available" : "Waiting for confirmation"}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {guest && guest.cards.some((card) => card.status === "REDEEMED") && (
            <section className="customer-rewards-card">
              <h2>Used</h2>
              <ul className="customer-rewards-list">
                {guest.cards.filter((card) => card.status === "REDEEMED").map((card) => (
                  <li key={card.id}><strong>{card.offer}</strong><span>{card.redeemedAt ? day(card.redeemedAt) : ""}</span></li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

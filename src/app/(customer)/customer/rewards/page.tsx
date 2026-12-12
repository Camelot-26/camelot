import { randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MyOccasionsForm } from "@/components/customer/my-occasions-form";
import { getCustomerBookingUser } from "@/lib/customer-booking";
import { getPrisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/rewards";
import { currentLevel, formatCardCode, GOLD_VISITS, visitsThisYear } from "@/lib/visits";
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
  const yearVisits = guest ? await visitsThisYear(prisma, guest.id) : 0;
  const qr = guest?.cardCode ? await QRCode.toString(guest.cardCode, { type: "svg", margin: 1, color: { dark: "#0c0909", light: "#ffffff" } }) : "";
  const requests = guest
    ? await prisma.seatRequest.findMany({ where: { guestId: guest.id }, include: { show: { select: { title: true, startsAt: true } } }, orderBy: { createdAt: "desc" }, take: 10 })
    : [];
  const now = new Date();
  const ready = guest?.cards.filter((card) => card.status === "ISSUED" && card.expiresAt > now) ?? [];
  const visits = guest?.visitCount ?? 0;
  const level = guest ? currentLevel(guest) : "MEMBER";
  const year = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric" }).format(now);

  return (
    <div className="customer-dashboard customer-rewards">
      <section className="customer-rewards-head">
        <p className="eyebrow">Camelot Rewards</p>
        <h1>{level === "GOLD" ? "Welcome back, Gold member." : visits >= 3 ? "Welcome back, regular." : "Your Camelot card"}</h1>
        <p>{visits === 0 ? "Show your card when you arrive. Your first visit earns a gift from the house for your next one." : `You have visited ${visits} ${visits === 1 ? "time" : "times"}.`}</p>
      </section>

      {guest?.cardCode && (
        <section className="customer-rewards-card customer-member-card">
          <CamelotCard
            footnote={level === "GOLD" ? `Gold through ${guest.goldUntil?.getUTCFullYear() ?? ""}` : `Member since ${guest.createdAt.getFullYear()}`}
            level={level}
            name={guest.name ?? customer.name}
            number={formatCardCode(guest.cardCode)}
            tier={level === "GOLD" ? "Gold" : "Member"}
          />
          <div className="customer-card-scan">
            <div aria-label={`Card code ${formatCardCode(guest.cardCode)}`} className="customer-card-qr" dangerouslySetInnerHTML={{ __html: qr }} role="img" />
            <p>Show this at the host stand when you arrive.</p>
            {level !== "GOLD" && (
              <>
                <p className="customer-card-progress-label"><span>Visits toward Gold in {year}</span><strong>{Math.min(yearVisits, GOLD_VISITS)} of {GOLD_VISITS}</strong></p>
                <div className="customer-card-progress"><b style={{ width: `${Math.min(100, (yearVisits / GOLD_VISITS) * 100)}%` }} /></div>
                <p>{GOLD_VISITS - Math.min(yearVisits, GOLD_VISITS)} more {GOLD_VISITS - yearVisits === 1 ? "visit" : "visits"} by Dec 31 and your card turns gold: a welcome drink every visit, priority tables and Gold nights. Visits start again at zero every New Year.</p>
              </>
            )}
            {level === "GOLD" && <p>Gold through Dec 31, {guest.goldUntil?.getUTCFullYear()}: a welcome drink every visit, priority tables and invitations to Gold nights. Five visits this year keeps it another year.</p>}
          </div>
        </section>
      )}

      {!phone && (
        <section className="customer-rewards-card">
          <h2>Add your mobile number</h2>
          <p>Your rewards are linked to your mobile number. Add it in your profile to see your gifts here.</p>
          <Link className="customer-primary-link" href="/customer/profile">Go to My Profile</Link>
        </section>
      )}

      {phone && (
        <>
          <section className="customer-rewards-card">
            <h2>Gifts ready to use</h2>
            {ready.length ? (
              <ul className="customer-rewards-list">
                {ready.map((card) => (
                  <li key={card.id}>
                    <strong>{card.offer}</strong>
                    <span>Code {card.code} · use by {day(card.expiresAt)}</span>
                    <Link href={`/reward/${card.code}`}>Show to your host</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p>No gifts waiting right now. Your manager gives one at the end of your visit.</p>
            )}
          </section>

          <section className="customer-rewards-card">
            <h2>Birthday and anniversary</h2>
            <p>Tell us your special days and we will invite you with a gift from the house.</p>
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
              <h2>Gifts enjoyed</h2>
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

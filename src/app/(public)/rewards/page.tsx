import type { Metadata } from "next";
import { FoundingListForm } from "@/components/layout/founding-list-form";
import { CamelotCard } from "@/components/rewards/camelot-card";

export const metadata: Metadata = {
  title: "Camelot Rewards — Camelot, Downtown Riverside",
  description: "Join Camelot Rewards free: gifts on your next visits, birthday and anniversary gifts, early show seats, and Gold after five visits.",
};

const TIERS = [
  {
    level: "MEMBER",
    title: "Member",
    how: "Join free, online or at the host stand",
    perks: ["Your card on your phone", "A gift from the house on your 2nd and 3rd visits", "Birthday and anniversary gift", "Show seats 48 hours before everyone else"],
  },
  {
    level: "GOLD",
    title: "Gold",
    how: "Earned automatically after 5 visits in a calendar year",
    perks: ["Everything in Member", "Welcome drink on every visit", "Priority tables on busy nights", "Invitations to Gold nights and chef tastings", "Physical gold card, handed over by the manager"],
  },
];

const STEPS = [
  ["1. Join", "Name, mobile and birthday. Your card is ready right away."],
  ["2. Show your card", "The host scans it when you arrive, so the visit counts."],
  ["3. Collect your gifts", "Your manager hands you a gift card for your next visit."],
  ["4. Go Gold", "Five visits between Jan 1 and Dec 31 and your card turns gold through the end of next year. Visits start again every New Year."],
];

export default function RewardsPage() {
  return (
    <div className="rewards-page">
      <section className="rewards-hero">
        <div>
          <p className="eyebrow">Camelot Rewards</p>
          <h1>Every visit <em>remembered.</em></h1>
          <p>Join free and your Camelot card lives on your phone. Come back and the house says thank you: a gift on your next visits, something on your birthday and anniversary, and early seats for shows.</p>
          <a className="button primary" href="#join">Join Camelot Rewards, free <span>↓</span></a>
        </div>
        <div className="rewards-hero-cards" aria-hidden="true">
          <CamelotCard footnote="Member since 2027" name="Jordan Lee" number="CM 4471 2208" tier="Member" />
          <CamelotCard footnote="Gold since 2027" level="GOLD" name="Rita Gomez" number="CM 1180 9934" tier="Gold" />
        </div>
      </section>

      <section className="rewards-tiers" aria-label="Levels">
        {TIERS.map((tier) => (
          <article className={`rewards-tier${tier.level === "GOLD" ? " is-featured" : ""}`} key={tier.title}>
            <CamelotCard footnote={tier.level === "GOLD" ? "Earned" : "Free"} level={tier.level} name="Your name" number="CM 0000 0000" tier={tier.title} />
            <h2>{tier.title}</h2>
            <p className="rewards-how">{tier.how}</p>
            <ul>{tier.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
          </article>
        ))}
      </section>

      <section className="rewards-steps">
        <h2>How it works</h2>
        <div>
          {STEPS.map(([title, text]) => (
            <article key={title}><h3>{title}</h3><p>{text}</p></article>
          ))}
        </div>
      </section>

      <section className="rewards-join founding-section" id="join">
        <div className="founding-copy">
          <p className="eyebrow">Join free</p>
          <h2>Your card, <em>in a minute.</em></h2>
          <p>Already on the Opening List? Join with the same mobile and your card is waiting.</p>
        </div>
        <FoundingListForm variant="rewards" />
      </section>
    </div>
  );
}

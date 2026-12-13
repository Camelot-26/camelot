import type { Metadata } from "next";
import { FoundingListForm } from "@/components/layout/founding-list-form";
import { CamelotCard } from "@/components/rewards/camelot-card";

export const metadata: Metadata = {
  title: "Camelot Rewards — Camelot, Downtown Riverside",
  description: "Join Camelot Rewards free: earn points on every dollar, a $20 reward every 500 points, birthday and anniversary gifts, and Champion and Pendragon levels.",
};

const TIERS = [
  {
    level: "KNIGHT",
    title: "Knight",
    how: "Free to join",
    perks: ["1 point per $1", "Dessert on us on your first visit", "A gift in your birthday month"],
  },
  {
    level: "CHAMPION",
    title: "Champion",
    how: "5 visits in a year",
    perks: ["2 points per $1", "A bottle on the house when you reach Champion", "Welcome drink and priority tables"],
  },
  {
    level: "PENDRAGON",
    title: "Pendragon",
    how: "$5,000 in a year, or by invitation",
    perks: ["5 points per $1", "Dinner for two when you reach Pendragon", "A personal host and a table held for you"],
  },
];

const STEPS = [
  ["1. Join free", "Your card is ready right away, on your phone."],
  ["2. Earn", "Show your card when you pay. Every dollar earns points."],
  ["3. Get $20", "Every 500 points becomes $20, added to your account automatically."],
];

export default function RewardsPage() {
  return (
    <div className="rewards-page">
      <section className="rewards-hero">
        <div>
          <p className="eyebrow">Camelot Rewards</p>
          <h1>Every visit <em>remembered.</em></h1>
          <p>Earn points on every dollar. 500 points = $20. Come back more and you earn faster.</p>
          <a className="button primary" href="#join">Join Camelot Rewards, free <span>↓</span></a>
        </div>
        <div className="rewards-hero-cards" aria-hidden="true">
          <CamelotCard footnote="Member since 2027" name="Jordan Lee" number="CM 4471 2208" tier="Knight" />
          <CamelotCard footnote="Champion 2027" level="CHAMPION" name="Rita Gomez" number="CM 1180 9934" tier="Champion" />
          <CamelotCard footnote="Pendragon 2027" level="PENDRAGON" name="Marcus Hale" number="CM 7702 4415" tier="Pendragon" />
        </div>
      </section>

      <section className="rewards-tiers" aria-label="Levels">
        {TIERS.map((tier) => (
          <article className={`rewards-tier${tier.level === "PENDRAGON" ? " is-featured" : ""}`} key={tier.title}>
            <CamelotCard footnote={tier.level === "KNIGHT" ? "Free" : tier.level === "PENDRAGON" ? "Earned or invited" : "Earned"} level={tier.level} name="Your name" number="CM 0000 0000" tier={tier.title} />
            <h2>{tier.title}</h2>
            <p className="rewards-how">{tier.how}</p>
            <ul>{tier.perks.map((perk) => <li key={perk}>{perk}</li>)}</ul>
          </article>
        ))}
      </section>

      <p className="rewards-fineprint">Double points every Tuesday and Wednesday. 250 points when a friend you invite joins and pays their first bill. Points are earned on the bill before tax and tip. $20 rewards apply to bills of $75 or more. Points expire after 12 months. Levels are earned each calendar year and last through the end of the next year.</p>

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

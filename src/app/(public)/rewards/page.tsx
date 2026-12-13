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
    how: "Free to join, online or at the host stand",
    perks: ["1 point per $1", "Every 500 points: a $20 reward, added automatically, for any bill of $75 or more", "Double points every Tuesday and Wednesday", "250 points for every friend you bring who joins", "Dessert on us on your first visit", "Birthday and anniversary gifts", "Show seats 48 hours before everyone else"],
  },
  {
    level: "CHAMPION",
    title: "Champion",
    how: "5 visits or 1,000 points between Jan 1 and Dec 31",
    perks: ["Everything for Knights", "2 points per $1", "A bottle on the house the night you become a Champion", "Welcome drink on every visit", "Priority tables on busy nights", "Invitations to Champion nights and chef tastings", "Silver Champion card, handed over by the manager"],
  },
  {
    level: "PENDRAGON",
    title: "Pendragon",
    how: "$5,000 spent between Jan 1 and Dec 31, or by invitation",
    perks: ["Everything for Champions", "5 points per $1", "Dinner for two on the house when you become a Pendragon", "A personal host: one number to text for tables", "A table held with 24 hours’ notice, even on sold-out nights", "A bottle on the house every quarter", "First call for private events and new menus", "Metal gold Pendragon card, handed over by the owner or GM"],
  },
];

const STEPS = [
  ["1. Join", "From anywhere. Your card and account are ready right away."],
  ["2. Earn", "Show your card when you pay. 1, 2 or 5 points per $1 by level, before tax and tip."],
  ["3. Get rewarded", "At 500 points, a $20 reward lands in your account. Gifts arrive automatically too."],
  ["4. Rise to Champion, then Pendragon", "Champion at 5 visits or 1,000 points in a year. Pendragon at $5,000 in a year. Both last through the end of next year."],
];

export default function RewardsPage() {
  return (
    <div className="rewards-page">
      <section className="rewards-hero">
        <div>
          <p className="eyebrow">Camelot Rewards</p>
          <h1>Every visit <em>remembered.</em></h1>
          <p>Earn points on every dollar you spend. Every 500 points becomes $20 to spend at Camelot, and the higher your level, the faster you earn. Rewards and gifts go into your account automatically.</p>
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

      <p className="rewards-fineprint">Points are earned on the bill before tax and tip, not on gift card purchases. Rewards apply to bills of $75 or more. Points expire 12 months after you earn them. Visits and progress toward Champion and Pendragon start again every January 1.</p>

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

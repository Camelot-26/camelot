/* eslint-disable @next/next/no-img-element */

/** The Camelot Rewards card: Member (wine) or Gold. Used on the website, My card and gift pages. */
export function CamelotCard({
  tier,
  name,
  number,
  footnote,
  level = "MEMBER",
  className = "",
}: {
  tier: string;
  name: string;
  number: string;
  footnote?: string;
  level?: "MEMBER" | "GOLD" | string;
  className?: string;
}) {
  return (
    <div className={`cm-card ${level === "GOLD" ? "cm-card-gold" : "cm-card-member"} ${className}`.trim()}>
      <span className="cm-card-tier">{tier}</span>
      <img alt="Camelot" className="cm-card-logo" src="/assets/camelot-logo-silver.png" />
      <span className="cm-card-name">{name}</span>
      <span className="cm-card-number">{number}</span>
      {footnote && <span className="cm-card-foot">{footnote}</span>}
    </div>
  );
}

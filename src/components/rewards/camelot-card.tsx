/* eslint-disable @next/next/no-img-element */

/** The Camelot Rewards card: Knight (wine), Champion (silver) or Pendragon (gold). */
export function CamelotCard({
  tier,
  name,
  number,
  footnote,
  level = "KNIGHT",
  className = "",
}: {
  tier: string;
  name: string;
  number: string;
  footnote?: string;
  level?: string;
  className?: string;
}) {
  const style = level === "PENDRAGON" ? "cm-card-pendragon" : level === "CHAMPION" ? "cm-card-champion" : "cm-card-member";
  return (
    <div className={`cm-card ${style} ${className}`.trim()}>
      <span className="cm-card-tier">{tier}</span>
      <img alt="Camelot" className="cm-card-logo" src="/assets/camelot-logo-silver.png" />
      <span className="cm-card-name">{name}</span>
      <span className="cm-card-number">{number}</span>
      {footnote && <span className="cm-card-foot">{footnote}</span>}
    </div>
  );
}

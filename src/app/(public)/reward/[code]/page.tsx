import { CamelotCard } from "@/components/rewards/camelot-card";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { RewardClaimForm } from "@/components/layout/reward-claim-form";
import { getPrisma } from "@/lib/prisma";
import { normalizeRewardCode } from "@/lib/rewards";

type RouteParams = Promise<{ code: string }>;

export const metadata: Metadata = {
  title: "Your Camelot reward",
  robots: { index: false, follow: false },
};

export default function RewardPage({ params }: { params: RouteParams }) {
  return (
    <section className="reward-page">
      <Suspense fallback={<p className="reward-loading">Opening your reward…</p>}>
        <RewardContent params={params} />
      </Suspense>
    </section>
  );
}

async function RewardContent({ params }: { params: RouteParams }) {
  await connection();
  const { code: rawCode } = await params;
  const code = normalizeRewardCode(decodeURIComponent(rawCode));
  let card = null;
  try {
    card = code
      ? await getPrisma().rewardCard.findUnique({
          where: { code },
          select: { code: true, offer: true, status: true, expiresAt: true, guestId: true },
        })
      : null;
  } catch (error) {
    console.error("Could not load reward card.", error);
    return (
      <div className="reward-card">
        <p className="eyebrow">Camelot rewards</p>
        <h1>Rewards are resting for a moment.</h1>
        <p>Please try again shortly, or simply show your card to your host.</p>
      </div>
    );
  }

  if (!card) {
    return (
      <div className="reward-card">
        <p className="eyebrow">Camelot rewards</p>
        <h1>We couldn&apos;t find this reward.</h1>
        <p>Please check the code on your card, or ask your host on your next visit.</p>
      </div>
    );
  }

  const expired = card.expiresAt < new Date();
  const usable = card.status === "ISSUED" && !expired;
  const expiry = card.expiresAt.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="reward-card">
      <p className="eyebrow">A gift from the house</p>
      <h1>{card.offer}</h1>
      <CamelotCard className="reward-gift-card" footnote={usable ? `Until ${card.expiresAt.toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : "Used"} name={card.offer} number={card.code} tier="A gift from Camelot" />
      <div className="reward-code" aria-label="Reward code">
        {card.code}
      </div>
      {usable ? (
        <p>
          Show this page or your card to your host. Valid until <strong>{expiry}</strong>.
        </p>
      ) : (
        <p>
          {card.status === "REDEEMED"
            ? "This reward has been enjoyed. We hope to see you again soon."
            : expired
              ? `This reward expired on ${expiry}.`
              : "This reward is no longer available."}
        </p>
      )}
      {usable && !card.guestId && <RewardClaimForm code={card.code} />}
    </div>
  );
}

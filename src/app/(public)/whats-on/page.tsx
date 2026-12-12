import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { WhatsOnList, type PublicShow } from "@/components/layout/whats-on-list";
import { getPrisma } from "@/lib/prisma";
import { saleState } from "@/lib/shows";
import { VENUE_TIME_ZONE } from "@/lib/tonight";

export const metadata: Metadata = {
  title: "What's On — Camelot, Downtown Riverside",
  description: "Live music, featured performances and special nights at Camelot in Downtown Riverside.",
};

export default function WhatsOnPage() {
  return (
    <section className="whats-on-page">
      <div className="whats-on-head">
        <p className="eyebrow">What&apos;s On</p>
        <h1>Live nights at <em>Camelot.</em></h1>
        <p>Request seats for any show. Members get early access before seats open to everyone.</p>
      </div>
      <Suspense fallback={<p className="whats-on-empty">Loading the calendar…</p>}>
        <ShowList />
      </Suspense>
    </section>
  );
}

async function ShowList() {
  await connection();
  const prisma = getPrisma();
  const now = new Date();
  const shows = await prisma.show.findMany({
    where: { status: "PUBLISHED", startsAt: { gt: now } },
    orderBy: { startsAt: "asc" },
    take: 60,
    include: { requests: { where: { status: { not: "DECLINED" } }, select: { partySize: true } } },
  });
  const list: PublicShow[] = shows.map((show) => {
    const taken = show.requests.reduce((sum, request) => sum + request.partySize, 0);
    return {
      id: show.id,
      title: show.title,
      category: show.category,
      description: show.description,
      date: show.startsAt.toLocaleDateString("en-US", { timeZone: VENUE_TIME_ZONE, weekday: "long", month: "long", day: "numeric" }),
      time: show.startsAt.toLocaleTimeString("en-US", { timeZone: VENUE_TIME_ZONE, hour: "numeric", minute: "2-digit" }),
      priceNote: show.priceNote,
      image: show.image,
      sale: saleState(show, taken, now),
      opensAt: (show.presaleAt ?? show.onSaleAt)?.toLocaleString("en-US", { timeZone: VENUE_TIME_ZONE, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) ?? null,
      publicAt: show.onSaleAt?.toLocaleString("en-US", { timeZone: VENUE_TIME_ZONE, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) ?? null,
      seatsLeft: show.capacity === null ? null : Math.max(show.capacity - taken, 0),
    };
  });
  return <WhatsOnList shows={list} />;
}

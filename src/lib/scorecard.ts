import "server-only";
import { getPrisma } from "@/lib/prisma";

const DAY = 24 * 60 * 60 * 1000;

function rate(part: number, whole: number) {
  return whole ? Math.round((part / whole) * 100) : null;
}

/** Weekly/monthly numbers for the GM and owner. Every figure comes from records in the system. */
export async function getScorecard(days: number, now = new Date()) {
  const prisma = getPrisma();
  const since = new Date(now.getTime() - days * DAY);
  const inPeriod = { gte: since, lte: now };

  const [
    newGuests, foundingSignups, totalGuests, regulars,
    cardsByGate, redeemedByGate, rewardCost, cardsByManager, redeemedByManager,
    comps, compsByReason,
    tasksDone, tasksDoneOnTime, tasksOverdueNow, tasksByRole, checklistDone, checklistDue,
    deliveries, deliveriesRejected, temps, tempsOut,
    feedback, feedbackLow, feedbackHandled,
    showsUpcoming, seatRequests, memberSeatRequests,
    bookings, billTotals,
  ] = await Promise.all([
    prisma.guest.count({ where: { createdAt: inPeriod } }),
    prisma.guest.count({ where: { createdAt: inPeriod, source: { in: ["opening-list", "founding-list"] } } }),
    prisma.guest.count(),
    prisma.guest.count({ where: { visitCount: { gte: 3 } } }),
    prisma.rewardCard.groupBy({ by: ["kind"], where: { issuedAt: inPeriod, status: { not: "VOID" } }, _count: { _all: true } }),
    prisma.rewardCard.groupBy({ by: ["kind"], where: { issuedAt: inPeriod, status: "REDEEMED" }, _count: { _all: true } }),
    prisma.rewardCard.aggregate({ where: { redeemedAt: inPeriod, status: "REDEEMED" }, _sum: { offerCost: true } }),
    prisma.rewardCard.groupBy({ by: ["issuedByName"], where: { issuedAt: inPeriod, status: { not: "VOID" }, kind: "staff" }, _count: { _all: true } }),
    prisma.rewardCard.groupBy({ by: ["issuedByName"], where: { issuedAt: inPeriod, status: "REDEEMED", kind: "staff" }, _count: { _all: true } }),
    prisma.compLog.aggregate({ where: { createdAt: inPeriod }, _sum: { amount: true }, _count: true }),
    prisma.compLog.groupBy({ by: ["reason"], where: { createdAt: inPeriod }, _sum: { amount: true }, _count: { _all: true } }),
    prisma.staffTask.count({ where: { status: "DONE", completedAt: inPeriod } }),
    prisma.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*)::bigint AS n FROM staff_tasks WHERE status = 'DONE' AND completed_at >= ${since} AND completed_at <= ${now} AND completed_at <= due_at`,
    prisma.staffTask.count({ where: { status: "OPEN", dueAt: { lt: now } } }),
    prisma.staffTask.groupBy({ by: ["role", "status"], where: { dueAt: inPeriod }, _count: { _all: true } }),
    prisma.staffTask.count({ where: { kind: "checklist", dueAt: inPeriod, status: "DONE" } }),
    prisma.staffTask.count({ where: { kind: "checklist", dueAt: inPeriod } }),
    prisma.deliveryLog.count({ where: { receivedAt: inPeriod } }),
    prisma.deliveryLog.count({ where: { receivedAt: inPeriod, status: { not: "ACCEPTED" } } }),
    prisma.temperatureLog.count({ where: { recordedAt: inPeriod } }),
    prisma.temperatureLog.count({ where: { recordedAt: inPeriod, inRange: false } }),
    prisma.guestFeedback.aggregate({ where: { createdAt: inPeriod }, _avg: { rating: true }, _count: true }),
    prisma.guestFeedback.count({ where: { createdAt: inPeriod, rating: { lte: 3 } } }),
    prisma.guestFeedback.count({ where: { createdAt: inPeriod, rating: { lte: 3 }, status: "HANDLED" } }),
    prisma.show.count({ where: { status: "PUBLISHED", startsAt: { gt: now } } }),
    prisma.seatRequest.aggregate({ where: { createdAt: inPeriod, status: { not: "DECLINED" } }, _sum: { partySize: true }, _count: true }),
    prisma.seatRequest.count({ where: { createdAt: inPeriod, isMember: true, status: { not: "DECLINED" } } }),
    prisma.booking.findMany({ where: { createdAt: inPeriod, deletedAt: null }, select: { adults: true, children: true, status: true } }),
    prisma.guestVisit.aggregate({ where: { at: inPeriod, spend: { not: null } }, _sum: { spend: true }, _count: true }),
  ]);

  const offerRow = (kind: string, label: string) => {
    const issued = cardsByGate.find((row) => row.kind === kind)?._count._all ?? 0;
    const redeemed = redeemedByGate.find((row) => row.kind === kind)?._count._all ?? 0;
    return { kind, label, issued, redeemed, returnRate: rate(redeemed, issued) };
  };
  const rewardSpend = Number(rewardCost._sum.offerCost ?? 0);
  const compSpend = Number(comps._sum.amount ?? 0);
  const roles = [...new Set(tasksByRole.map((row) => row.role))].sort();

  return {
    days,
    guests: { newGuests, foundingSignups, totalGuests, regulars },
    offers: [
      offerRow("points_reward", "$20 points rewards used"),
      offerRow("miss_you", "\u201cWe miss you\u201d brought back"),
      offerRow("birthday", "Birthday offers used"),
      offerRow("first_visit", "First visit gifts used"),
    ],
    spend: {
      total: Number(billTotals._sum.spend ?? 0),
      bills: billTotals._count,
      perVisit: billTotals._count ? Number(billTotals._sum.spend ?? 0) / billTotals._count : null,
    },
    managers: cardsByManager
      .map((row) => {
        const redeemed = redeemedByManager.find((item) => item.issuedByName === row.issuedByName)?._count._all ?? 0;
        return { name: row.issuedByName ?? "Unknown", issued: row._count._all, redeemed, returnRate: rate(redeemed, row._count._all) };
      })
      .sort((a, b) => b.issued - a.issued),
    cost: {
      rewards: rewardSpend,
      comps: compSpend,
      compCount: comps._count,
      perRegular: regulars ? (rewardSpend + compSpend) / regulars : null,
      compsByReason: compsByReason.map((row) => ({ reason: row.reason, count: row._count._all, amount: Number(row._sum.amount ?? 0) })),
    },
    tasks: {
      done: tasksDone,
      onTimeRate: rate(Number(tasksDoneOnTime[0]?.n ?? 0), tasksDone),
      overdueNow: tasksOverdueNow,
      checklistRate: rate(checklistDone, checklistDue),
      byRole: roles.map((role) => {
        const count = (status: string) => tasksByRole.find((row) => row.role === role && row.status === status)?._count._all ?? 0;
        const done = count("DONE");
        const open = count("OPEN");
        return { role, done, open, rate: rate(done, done + open) };
      }),
    },
    safety: { deliveries, deliveriesRejected, temps, tempsOut },
    feedback: { average: feedback._avg.rating, count: feedback._count, low: feedbackLow, lowHandled: feedbackHandled },
    shows: { upcoming: showsUpcoming, seats: seatRequests._sum.partySize ?? 0, requests: seatRequests._count, memberShare: rate(memberSeatRequests, seatRequests._count) },
    bookings: {
      count: bookings.length,
      covers: bookings.reduce((sum, booking) => sum + booking.adults + booking.children, 0),
      noShows: bookings.filter((booking) => booking.status === "NO_SHOW").length,
    },
  };
}
export type Scorecard = Awaited<ReturnType<typeof getScorecard>>;

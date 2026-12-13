import "server-only";
import { currentLevel } from "@/lib/levels";
import { getPrisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/rewards";

export const VENUE_TIME_ZONE = "America/Los_Angeles";

/** Today's date at the venue as YYYY-MM-DD, plus month and day numbers. */
export function venueToday(now = new Date()) {
  const iso = new Intl.DateTimeFormat("en-CA", {
    timeZone: VENUE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return { iso, month: Number(iso.slice(5, 7)), day: Number(iso.slice(8, 10)) };
}

export type TonightBooking = {
  id: string;
  time: string;
  name: string;
  partySize: number;
  occasion: string | null;
  status: string;
  visitLabel: string;
  firstVisit: boolean;
  celebration: string | null;
  notes: string | null;
  phone: string | null;
  level: string | null;
  points: number;
  offersReady: number;
  checkedIn: boolean;
};

export type TonightData = Awaited<ReturnType<typeof getTonightData>>;

export async function getTonightData(now = new Date()) {
  const prisma = getPrisma();
  const today = venueToday(now);
  const todayDate = new Date(`${today.iso}T00:00:00.000Z`);
  const in3Days = new Date(now.getTime() + 3 * 86_400_000);

  const [unhappyGuests, bookings, occasionGuests, expiringCards, followUps, newEnquiries, overdueTasks] = await Promise.all([
    prisma.guestFeedback.count({ where: { status: "NEW", rating: { lte: 3 } } }),
    prisma.booking.findMany({
      where: { bookingDate: todayDate, deletedAt: null, status: { in: ["PENDING", "CONFIRMED"] } },
      orderBy: { bookingTime: "asc" },
      include: { customer: { select: { name: true, phone: true } } },
    }),
    prisma.guest.findMany({
      where: { OR: [{ birthMonth: today.month }, { anniversaryMonth: today.month }] },
      select: {
        id: true, name: true, phone: true, visitCount: true,
        birthMonth: true, birthDay: true, anniversaryMonth: true, anniversaryDay: true,
      },
      take: 200,
    }),
    prisma.rewardCard.findMany({
      where: { status: "ISSUED", expiresAt: { gte: now, lte: in3Days } },
      orderBy: { expiresAt: "asc" },
      include: { guest: { select: { name: true, phone: true } } },
      take: 50,
    }),
    prisma.enquiry.findMany({
      where: {
        deletedAt: null,
        nextFollowUpAt: { lte: now },
        status: { notIn: ["CONVERTED", "CLOSED", "LOST"] },
      },
      orderBy: { nextFollowUpAt: "asc" },
      select: { id: true, enquiryNumber: true, customerName: true, subject: true, nextFollowUpAt: true },
      take: 20,
    }),
    prisma.enquiry.count({ where: { deletedAt: null, status: "NEW" } }),
    prisma.staffTask.count({ where: { status: "OPEN", dueAt: { lt: now } } }),
  ]);

  // Camelot Rewards today.
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  const [billsToday, newMembers, usedRecently] = await Promise.all([
    prisma.guestVisit.aggregate({ where: { visitDate: todayDate, spend: { not: null } }, _sum: { spend: true }, _count: true }),
    prisma.guest.count({ where: { createdAt: { gte: weekAgo } } }),
    prisma.rewardCard.findMany({ where: { status: "REDEEMED", redeemedAt: { gte: new Date(now.getTime() - 30 * 3_600_000) } }, select: { redeemedAt: true, offerCost: true } }),
  ]);
  const offersUsedToday = usedRecently.filter((card) => card.redeemedAt && venueToday(card.redeemedAt).iso === today.iso);

  // Match bookings to guest records by mobile number.
  const phones = bookings
    .map((booking) => normalizePhone(booking.customer.phone ?? ""))
    .filter((phone): phone is string => Boolean(phone));
  const guests = phones.length
    ? await prisma.guest.findMany({
        where: { phone: { in: phones } },
        select: { phone: true, visitCount: true, birthMonth: true, anniversaryMonth: true, notes: true, level: true, levelUntil: true, pendragonInvite: true, lastVisitAt: true, pointsBalance: true, _count: { select: { cards: { where: { status: "ISSUED", expiresAt: { gt: now } } } } } },
      })
    : [];
  const guestByPhone = new Map(guests.map((guest) => [guest.phone, guest]));

  const tonight: TonightBooking[] = bookings.map((booking) => {
    const phone = normalizePhone(booking.customer.phone ?? "");
    const guest = phone ? guestByPhone.get(phone) : undefined;
    const checkedIn = Boolean(
      guest?.lastVisitAt &&
        new Intl.DateTimeFormat("en-CA", { timeZone: VENUE_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(guest.lastVisitAt) === today.iso,
    );
    // Tonight's visit number: if already checked in, today's visit is already counted.
    const visits = (guest?.visitCount ?? 0) - (checkedIn ? 1 : 0);
    const celebrations = [
      guest?.birthMonth === today.month ? "Birthday month" : null,
      guest?.anniversaryMonth === today.month ? "Anniversary month" : null,
    ].filter(Boolean);
    return {
      id: booking.id,
      time: booking.bookingTime,
      name: booking.customer.name,
      partySize: booking.adults + booking.children,
      occasion: booking.occasion,
      status: booking.status,
      firstVisit: visits === 0,
      visitLabel: visits === 0 ? "First visit" : `Visit ${visits + 1}`,
      celebration: celebrations.length ? celebrations.join(", ") : null,
      notes: guest?.notes ?? null,
      phone,
      level: guest ? currentLevel(guest) : null,
      points: guest?.pointsBalance ?? 0,
      offersReady: guest?._count.cards ?? 0,
      checkedIn,
    };
  });

  const occasions = occasionGuests
    .flatMap((guest) => [
      guest.birthMonth === today.month && guest.birthDay
        ? { id: `${guest.id}-b`, name: guest.name ?? "Guest", phone: guest.phone, kind: "Birthday", day: guest.birthDay, visits: guest.visitCount }
        : null,
      guest.anniversaryMonth === today.month && guest.anniversaryDay
        ? { id: `${guest.id}-a`, name: guest.name ?? "Guest", phone: guest.phone, kind: "Anniversary", day: guest.anniversaryDay, visits: guest.visitCount }
        : null,
    ])
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.day - b.day);

  return {
    today,
    tonight,
    covers: tonight.reduce((sum, booking) => sum + booking.partySize, 0),
    firstTimers: tonight.filter((booking) => booking.firstVisit).length,
    rewards: {
      checkedIn: billsToday._count,
      billsTotal: Number(billsToday._sum.spend ?? 0),
      newMembers,
      offersUsed: offersUsedToday.length,
      offersCost: offersUsedToday.reduce((sum, card) => sum + Number(card.offerCost ?? 0), 0),
      topGuests: tonight.filter((booking) => booking.level === "CHAMPION" || booking.level === "PENDRAGON"),
    },
    occasions,
    expiringCards: expiringCards.map((card) => ({
      id: card.id,
      code: card.code,
      offer: card.offer,
      guest: card.guest?.name ?? (card.guest ? card.guest.phone : "Not linked"),
      phone: card.guest?.phone ?? null,
      expiresAt: card.expiresAt,
    })),
    followUps,
    newEnquiries,
    overdueTasks,
    unhappyGuests,
  };
}

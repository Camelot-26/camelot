import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { venueDateTime } from "@/lib/tasks";
import { venueToday } from "@/lib/tonight";

export const GOLD_VISITS = 5;

type Tx = Prisma.TransactionClient;

/** "CM44712208" → "CM 4471 2208" for screens and cards. */
export function formatCardCode(code: string | null | undefined) {
  if (!code) return "";
  const m = code.match(/^CM(\d{4})(\d{4})$/);
  return m ? `CM ${m[1]} ${m[2]}` : code;
}

/** Accepts "cm 4471 2208", "CM-4471-2208" or "44712208". */
export function normalizeCardCode(input: unknown) {
  if (typeof input !== "string") return null;
  const cleaned = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^CM\d{8}$/.test(cleaned)) return cleaned;
  if (/^\d{8}$/.test(cleaned)) return `CM${cleaned}`;
  return null;
}

/** Jan 1 of the venue's current year, as a visit date. */
function yearStart(todayIso: string) {
  return new Date(`${todayIso.slice(0, 4)}-01-01T00:00:00.000Z`);
}

/** Gold earned this year lasts through Dec 31 of next year. */
function goldEndFor(todayIso: string) {
  return new Date(`${Number(todayIso.slice(0, 4)) + 1}-12-31T00:00:00.000Z`);
}

/** MEMBER or GOLD as of today: Gold that ran out drops back to Member. */
export function currentLevel(guest: { level: string; goldUntil: Date | null }) {
  if (guest.level !== "GOLD") return "MEMBER";
  if (!guest.goldUntil) return "GOLD";
  return guest.goldUntil.toISOString().slice(0, 10) >= venueToday().iso ? "GOLD" : "MEMBER";
}

/** Rounds a bill total to cents; null when missing or not a positive amount. */
export function parseBillTotal(value: unknown) {
  const raw = typeof value === "number" ? value : typeof value === "string" ? Number(value.replace(/[$,\s]/g, "")) : NaN;
  if (!Number.isFinite(raw) || raw <= 0 || raw > 50_000) return null;
  return Math.round(raw * 100) / 100;
}

/**
 * Counts a visit for today (venue time). A guest is counted once per day, so checking in,
 * redeeming a gift and giving the next gift on the same night is still one visit.
 * A bill total, when given, is added to tonight's visit and the guest's running spend.
 * Visits count Jan 1 to Dec 31 and start again at zero each New Year. Five in a year
 * makes the guest Gold for the rest of that year and all of the next.
 */
export async function recordVisit(tx: Tx, guestId: string, byName: string | null, source: string, spend: number | null = null) {
  const today = venueToday();
  const visitDate = new Date(`${today.iso}T00:00:00.000Z`);
  const now = new Date();
  const created = await tx.guestVisit.createMany({
    data: [{ id: randomUUID(), guestId, visitDate, source, byName, spend }],
    skipDuplicates: true,
  });
  const counted = created.count === 1;
  if (!counted && spend !== null) {
    await tx.guestVisit.update({
      where: { guestId_visitDate: { guestId, visitDate } },
      data: { spend: { increment: spend } },
    });
  }
  const guest = await tx.guest.update({
    where: { id: guestId },
    data: {
      ...(counted ? { visitCount: { increment: 1 }, lastVisitAt: now } : {}),
      ...(spend !== null ? { totalSpend: { increment: spend } } : {}),
    },
  });
  if (counted && !guest.firstVisitAt) {
    await tx.guest.update({ where: { id: guestId }, data: { firstVisitAt: now } });
  }

  // Gold that ran out at the end of last year drops back to Member.
  const wasGold = currentLevel(guest) === "GOLD";
  if (guest.level === "GOLD" && !wasGold) {
    await tx.guest.update({ where: { id: guestId }, data: { level: "MEMBER" } });
  }

  let becameGold = false;
  const yearVisits = await tx.guestVisit.count({ where: { guestId, visitDate: { gte: yearStart(today.iso) } } });
  const goldEnd = goldEndFor(today.iso);
  if (yearVisits >= GOLD_VISITS && (!wasGold || !guest.goldUntil || guest.goldUntil < goldEnd)) {
    await tx.guest.update({
      where: { id: guestId },
      data: { level: "GOLD", goldUntil: goldEnd, ...(wasGold ? {} : { goldSince: now }) },
    });
    if (!wasGold) {
      await tx.staffTask.createMany({
        data: [{
          id: randomUUID(),
          title: `Hand ${guest.name ?? "this guest"} their gold card`,
          details: `${guest.name ?? "This guest"} just reached Gold (${GOLD_VISITS} visits this year). Gold lasts through Dec 31, ${goldEnd.getUTCFullYear()}. Present the physical gold card at the table and thank them.`,
          kind: "gold",
          role: "Manager",
          dueAt: venueDateTime(today.iso, "23:59"),
          sourceKey: `gold:${guestId}:${today.iso.slice(0, 4)}`,
          link: "/admin/rewards",
          createdByName: "Camelot Rewards",
        }],
        skipDuplicates: true,
      });
      becameGold = true;
    }
  }
  const tonight = await tx.guestVisit.findUnique({ where: { guestId_visitDate: { guestId, visitDate } }, select: { spend: true } });
  return {
    counted,
    becameGold,
    visitCount: guest.visitCount,
    tonightSpend: tonight?.spend ? Number(tonight.spend) : null,
  };
}

/** Visits since Jan 1 (venue time), for the guest's progress toward Gold. Resets each New Year. */
export async function visitsThisYear(tx: Tx, guestId: string) {
  return tx.guestVisit.count({ where: { guestId, visitDate: { gte: yearStart(venueToday().iso) } } });
}

import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { venueDateTime } from "@/lib/tasks";
import { venueToday } from "@/lib/tonight";

export const GOLD_VISITS = 5;
export const GOLD_WINDOW_DAYS = 365;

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

/**
 * Counts a visit for today (venue time). A guest is counted once per day, so checking in,
 * redeeming a gift and giving the next gift on the same night is still one visit.
 * Returns whether this call counted a new visit and whether the guest just reached Gold.
 */
export async function recordVisit(tx: Tx, guestId: string, byName: string | null, source: string) {
  const today = venueToday();
  const visitDate = new Date(`${today.iso}T00:00:00.000Z`);
  const now = new Date();
  const created = await tx.guestVisit.createMany({
    data: [{ id: randomUUID(), guestId, visitDate, source, byName }],
    skipDuplicates: true,
  });
  const counted = created.count === 1;
  const guest = counted
    ? await tx.guest.update({
        where: { id: guestId },
        data: { visitCount: { increment: 1 }, lastVisitAt: now },
      })
    : await tx.guest.findUniqueOrThrow({ where: { id: guestId } });
  if (counted && !guest.firstVisitAt) {
    await tx.guest.update({ where: { id: guestId }, data: { firstVisitAt: now } });
  }

  let becameGold = false;
  if (guest.level !== "GOLD") {
    const since = new Date(visitDate.getTime() - GOLD_WINDOW_DAYS * 86_400_000);
    const recent = await tx.guestVisit.count({ where: { guestId, visitDate: { gt: since } } });
    if (recent >= GOLD_VISITS) {
      await tx.guest.update({ where: { id: guestId }, data: { level: "GOLD", goldSince: now } });
      await tx.staffTask.createMany({
        data: [{
          id: randomUUID(),
          title: `Hand ${guest.name ?? "this guest"} their gold card`,
          details: `${guest.name ?? "This guest"} just reached Gold (${GOLD_VISITS} visits in 12 months). Present the physical gold card at the table and thank them.`,
          kind: "gold",
          role: "Manager",
          dueAt: venueDateTime(today.iso, "23:59"),
          sourceKey: `gold:${guestId}`,
          link: "/admin/rewards",
          createdByName: "Camelot Rewards",
        }],
        skipDuplicates: true,
      });
      becameGold = true;
    }
  }
  return { counted, becameGold, visitCount: guest.visitCount };
}

/** Visits in the last 12 months, for the guest's progress toward Gold. */
export async function visitsThisYear(tx: Tx, guestId: string) {
  const today = venueToday();
  const visitDate = new Date(`${today.iso}T00:00:00.000Z`);
  const since = new Date(visitDate.getTime() - GOLD_WINDOW_DAYS * 86_400_000);
  return tx.guestVisit.count({ where: { guestId, visitDate: { gt: since } } });
}

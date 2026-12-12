"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { currentLevel, formatCardCode, normalizeCardCode, parseBillTotal, recordVisit, visitsThisYear, GOLD_VISITS } from "@/lib/visits";
import { getPrisma } from "@/lib/prisma";
import {
  DEFAULT_REWARD_VALID_DAYS,
  generateRewardCode,
  normalizePhone,
  formatPhone,
  normalizeRewardCode,
} from "@/lib/rewards";

export type RewardActionResult =
  | { success: true; message: string; code?: string }
  | { success: false; message: string };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max);
}

async function currentStaff() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return { id: session?.user.id ?? null, name: session?.user.name ?? null };
}

/**
 * Manager logs a reward card at the table.
 * Physical card: type the pre-printed code. Digital card: leave code blank to generate one.
 * Giving a card on gate N means the guest is on visit N now.
 */
export async function issueRewardCard(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("rewards.manage");
  if (!record(value)) return { success: false, message: "Enter the card details." };

  const gate = Number(value.gate);
  if (![1, 2, 3].includes(gate)) return { success: false, message: "Choose 1st, 2nd or 3rd visit." };

  const offer = cleanText(value.offer, 160);
  if (!offer) return { success: false, message: "Write the offer exactly as on the card." };

  const costInput = cleanText(value.offerCost, 12);
  const offerCost = costInput === "" ? null : Number(costInput);
  if (offerCost !== null && (!Number.isFinite(offerCost) || offerCost < 0 || offerCost > 1000)) {
    return { success: false, message: "Enter the cost to Camelot in dollars, e.g. 7." };
  }

  const validDays = cleanText(value.validDays, 4) === "" ? DEFAULT_REWARD_VALID_DAYS : Number(value.validDays);
  if (!Number.isInteger(validDays) || validDays < 1 || validDays > 365) {
    return { success: false, message: "Valid days must be between 1 and 365." };
  }

  const rawCode = cleanText(value.code, 20);
  const channel = rawCode ? "physical" : "digital";
  const code = rawCode ? normalizeRewardCode(rawCode) : generateRewardCode(randomBytes);
  if (!code) {
    return { success: false, message: "That card code is not valid. It looks like CM-4K7P9X." };
  }

  const phoneInput = cleanText(value.phone, 40);
  const phone = phoneInput ? normalizePhone(phoneInput) : null;
  if (phoneInput && !phone) return { success: false, message: "Enter a valid phone number." };
  const guestName = cleanText(value.guestName, 120) || null;
  const notes = cleanText(value.notes, 500) || null;

  const prisma = getPrisma();
  const staff = await currentStaff();
  const now = new Date();

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.rewardCard.findUnique({ where: { code } });
      if (existing) throw new Error("DUPLICATE_CODE");

      let guestId: string | null = null;
      if (phone) {
        const guest = await tx.guest.upsert({
          where: { phone },
          create: {
            id: randomUUID(),
            phone,
            name: guestName,
            visitCount: gate - 1,
            firstVisitAt: now,
            lastVisitAt: now,
          },
          update: { lastVisitAt: now, ...(guestName ? { name: guestName } : {}) },
        });
        // A gift is given at the end of a visit, so tonight counts as a visit.
        await recordVisit(tx, guest.id, staff.name, "gift-given");
        const fresh = await tx.guest.findUniqueOrThrow({ where: { id: guest.id } });
        if (fresh.visitCount < gate) {
          await tx.guest.update({ where: { id: guest.id }, data: { visitCount: gate } });
        }
        guestId = guest.id;
      }

      await tx.rewardCard.create({
        data: {
          id: randomUUID(),
          code,
          gate,
          offer,
          offerCost,
          channel,
          guestId,
          issuedById: staff.id,
          issuedByName: staff.name,
          expiresAt: new Date(now.getTime() + validDays * 86_400_000),
          notes,
        },
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "DUPLICATE_CODE") {
      return { success: false, message: `Card ${code} was already logged. Use a new card.` };
    }
    console.error("Could not issue reward card.", error);
    return { success: false, message: "Could not save the card. Please try again." };
  }

  revalidatePath("/admin/rewards");
  return {
    success: true,
    code,
    message:
      channel === "digital"
        ? `Digital reward ${code} created. Share the link /reward/${code} with the guest.`
        : `Card ${code} logged.`,
  };
}

/** Staff redeems a card on the guest's return visit. Counts the visit. */
export async function redeemRewardCard(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("rewards.view");
  if (!record(value)) return { success: false, message: "Enter a card code." };
  const code = normalizeRewardCode(value.code);
  if (!code) return { success: false, message: "That code is not valid. It looks like CM-4K7P9X." };

  const phoneInput = cleanText(value.phone, 40);
  const phone = phoneInput ? normalizePhone(phoneInput) : null;
  if (phoneInput && !phone) return { success: false, message: "Enter a valid phone number." };

  const prisma = getPrisma();
  const staff = await currentStaff();
  const now = new Date();

  const card = await prisma.rewardCard.findUnique({ where: { code } });
  if (!card) return { success: false, message: `No card ${code} found. Check the code.` };
  if (card.status === "REDEEMED") {
    return {
      success: false,
      message: `Already used on ${card.redeemedAt?.toLocaleDateString("en-US") ?? "an earlier visit"}.`,
    };
  }
  if (card.status === "VOID") return { success: false, message: "This card was cancelled." };
  if (card.expiresAt < now) {
    return {
      success: false,
      message: `Expired on ${card.expiresAt.toLocaleDateString("en-US")}. Manager may honor it as a courtesy and issue a new card.`,
    };
  }

  const returnVisit = card.gate + 1;
  await prisma.$transaction(async (tx) => {
    let guestId = card.guestId;
    if (!guestId && phone) {
      const guest = await tx.guest.upsert({
        where: { phone },
        create: { id: randomUUID(), phone, visitCount: returnVisit - 1, firstVisitAt: card.issuedAt, lastVisitAt: now },
        update: {},
      });
      guestId = guest.id;
    }
    if (guestId) {
      await recordVisit(tx, guestId, staff.name, "gift-redeemed");
      const guest = await tx.guest.findUniqueOrThrow({ where: { id: guestId } });
      if (guest.visitCount < returnVisit) {
        await tx.guest.update({ where: { id: guestId }, data: { visitCount: returnVisit } });
      }
    }
    // Conditional update protects against two staff redeeming the same card at once.
    const updated = await tx.rewardCard.updateMany({
      where: { id: card.id, status: "ISSUED" },
      data: { status: "REDEEMED", redeemedAt: now, redeemedByName: staff.name, guestId },
    });
    if (updated.count !== 1) throw new Error("ALREADY_REDEEMED");
  });

  revalidatePath("/admin/rewards");
  const next =
    returnVisit >= 3
      ? "Third visit: give the 3rd visit gift. This guest is now a regular."
      : `Visit ${returnVisit}: manager should visit the table and hand-write the 2nd visit gift card.`;
  return { success: true, message: `Redeemed: ${card.offer}. ${next}` };
}

export async function voidRewardCard(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("rewards.manage");
  if (!record(value) || typeof value.id !== "string") return { success: false, message: "Select a card." };
  const updated = await getPrisma().rewardCard.updateMany({
    where: { id: value.id, status: "ISSUED" },
    data: { status: "VOID" },
  });
  revalidatePath("/admin/rewards");
  return updated.count === 1
    ? { success: true, message: "Card cancelled." }
    : { success: false, message: "Only unused cards can be cancelled." };
}

export type CheckInGuest = {
  id: string;
  name: string;
  phone: string;
  cardCode: string;
  level: string;
  visitCount: number;
  visitsThisYear: number;
  birthdayThisMonth: boolean;
  anniversaryThisMonth: boolean;
  giftsReady: { code: string; offer: string; expires: string }[];
  notes: string | null;
};

export type CheckInResult =
  | { success: true; message: string; guest: CheckInGuest; counted: boolean; becameGold: boolean }
  | { success: false; message: string; matches?: { id: string; name: string; phoneEnd: string; cardCode: string }[]; canAdd?: boolean };

/**
 * Host checks a guest in: by card number, full mobile, or the last 4 digits of the mobile.
 * Counts the visit once per day and tells the host what to do next.
 */
export async function checkInGuest(value: unknown): Promise<CheckInResult> {
  const actor = await requireAdminPermission("rewards.view");
  if (!record(value)) return { success: false, message: "Enter a card number or mobile." };
  const query = cleanText(value.query, 40);
  const guestIdInput = typeof value.guestId === "string" ? value.guestId : null;
  const addName = cleanText(value.name, 120) || null;
  const total = parseBillTotal(value.total);
  if (total === null) return { success: false, message: "Enter the bill total. A visit counts once the guest has paid." };
  const prisma = getPrisma();
  const staff = await currentStaff();

  let guestId = guestIdInput;
  if (!guestId) {
    const card = normalizeCardCode(query);
    const phone = normalizePhone(query);
    const digits = query.replace(/\D/g, "");
    if (card) {
      guestId = (await prisma.guest.findUnique({ where: { cardCode: card }, select: { id: true } }))?.id ?? null;
      if (!guestId) return { success: false, message: `No guest with card ${formatCardCode(card)}.` };
    } else if (phone) {
      guestId = (await prisma.guest.findUnique({ where: { phone }, select: { id: true } }))?.id ?? null;
      if (!guestId && value.add === true) {
        guestId = (await prisma.guest.create({ data: { id: randomUUID(), phone, name: addName, source: "check-in" }, select: { id: true } })).id;
      }
      if (!guestId) return { success: false, message: "Not a member yet. Add them now: it’s free and their card starts tonight.", canAdd: true };
    } else if (digits.length === 4) {
      const matches = await prisma.guest.findMany({ where: { phone: { endsWith: digits } }, take: 6, select: { id: true, name: true, phone: true, cardCode: true } });
      if (!matches.length) return { success: false, message: `No guest with a mobile ending in ${digits}.` };
      if (matches.length > 1) {
        return { success: false, message: "More than one guest matches. Pick the right one.", matches: matches.map((m) => ({ id: m.id, name: m.name ?? "Guest", phoneEnd: m.phone.slice(-4), cardCode: formatCardCode(m.cardCode) })) };
      }
      guestId = matches[0].id;
    } else {
      return { success: false, message: "Enter a card number (CM 4471 2208), a mobile, or the last 4 digits." };
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const visit = await recordVisit(tx, guestId, staff.name, "check-in", total);
    const guest = await tx.guest.findUniqueOrThrow({
      where: { id: guestId },
      include: { cards: { where: { status: "ISSUED", expiresAt: { gt: new Date() } }, orderBy: { expiresAt: "asc" } } },
    });
    return { visit, guest, yearVisits: await visitsThisYear(tx, guestId) };
  });

  const month = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", month: "numeric" }).format(new Date()));
  const g = result.guest;
  const full = actor.isSuperAdmin || actor.adminPermissions.includes("guests.manage");
  const guest: CheckInGuest = {
    id: g.id,
    name: g.name ?? "Guest",
    phone: full ? formatPhone(g.phone) : `••• •••-${g.phone.slice(-4)}`,
    cardCode: formatCardCode(g.cardCode),
    level: currentLevel(g),
    visitCount: g.visitCount,
    visitsThisYear: result.yearVisits,
    birthdayThisMonth: g.birthMonth === month,
    anniversaryThisMonth: g.anniversaryMonth === month,
    giftsReady: g.cards.map((c) => ({ code: c.code, offer: c.offer, expires: c.expiresAt.toLocaleDateString("en-US", { month: "short", day: "numeric" }) })),
    notes: g.notes,
  };

  const steps: string[] = [];
  if (result.visit.becameGold) steps.push(`${guest.name} just reached Gold. A manager task was created to hand over the gold card.`);
  else if (guest.level === "GOLD") steps.push("Gold member: welcome drink on the house.");
  if (guest.giftsReady.length) steps.push(`Gift ready: ${guest.giftsReady[0].offer} (${guest.giftsReady[0].code}). Redeem it when they order.`);
  if (guest.visitCount === 1) steps.push("First visit: the manager greets the table and hand-writes the 1st visit gift card at the end.");
  else if (guest.visitCount === 2 && !guest.giftsReady.length) steps.push("2nd visit: the manager visits the table.");
  if (guest.birthdayThisMonth) steps.push("Birthday this month.");
  if (guest.anniversaryThisMonth) steps.push("Anniversary this month.");
  if (guest.level !== "GOLD") steps.push(`${guest.visitsThisYear} of ${GOLD_VISITS} visits toward Gold.`);

  revalidatePath("/admin/rewards");
  revalidatePath("/admin/dashboard");
  return {
    success: true,
    counted: result.visit.counted,
    becameGold: result.visit.becameGold,
    guest,
    message: `${result.visit.counted ? `Checked in: visit ${guest.visitCount}, bill $${total.toFixed(2)}.` : `Already checked in today, so this visit is counted once. Added $${total.toFixed(2)} to tonight’s total ($${(result.visit.tonightSpend ?? total).toFixed(2)}).`} ${steps.join(" ")}`,
  };
}

"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";
import {
  DEFAULT_REWARD_VALID_DAYS,
  generateRewardCode,
  normalizePhone,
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
  await requireAdminPermission("marketing.manage");
  if (!record(value)) return { success: false, message: "Enter the card details." };

  const gate = Number(value.gate);
  if (![1, 2, 3].includes(gate)) return { success: false, message: "Choose gate 1, 2 or 3." };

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
        const guest = await tx.rewardGuest.upsert({
          where: { phone },
          create: {
            id: randomUUID(),
            phone,
            name: guestName,
            visitCount: gate,
            firstVisitAt: now,
            lastVisitAt: now,
          },
          update: { lastVisitAt: now, ...(guestName ? { name: guestName } : {}) },
        });
        if (guest.visitCount < gate) {
          await tx.rewardGuest.update({ where: { id: guest.id }, data: { visitCount: gate } });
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
  await requireAdminPermission("marketing.manage");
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
      const guest = await tx.rewardGuest.upsert({
        where: { phone },
        create: { id: randomUUID(), phone, visitCount: returnVisit, firstVisitAt: card.issuedAt, lastVisitAt: now },
        update: {},
      });
      guestId = guest.id;
    }
    if (guestId) {
      const guest = await tx.rewardGuest.findUnique({ where: { id: guestId } });
      await tx.rewardGuest.update({
        where: { id: guestId },
        data: { lastVisitAt: now, visitCount: Math.max(guest?.visitCount ?? 0, returnVisit) },
      });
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
      ? "Third visit: give the Gate 3 reward and enrol them in the Round Table."
      : `Visit ${returnVisit}: manager should visit the table and hand-write the Gate ${returnVisit} card.`;
  return { success: true, message: `Redeemed: ${card.offer}. ${next}` };
}

export async function voidRewardCard(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("marketing.manage");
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

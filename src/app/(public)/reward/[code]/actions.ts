"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { isPublicEnquiryRateLimited } from "@/lib/public-enquiry-protection";
import { getPrisma } from "@/lib/prisma";
import { normalizePhone, normalizeRewardCode } from "@/lib/rewards";

export type ClaimResult = { success: boolean; message: string };

/** Guest scans the QR on their card and saves it to their phone number. */
export async function claimReward(formData: FormData): Promise<ClaimResult> {
  if (typeof formData.get("website") === "string" && String(formData.get("website")).trim()) {
    return { success: false, message: "Please refresh the page and try again." };
  }
  if (isPublicEnquiryRateLimited(await headers())) {
    return { success: false, message: "Too many attempts. Please wait a few minutes." };
  }
  const code = normalizeRewardCode(formData.get("code"));
  const phone = normalizePhone(formData.get("phone"));
  const rawName = formData.get("name");
  const name = typeof rawName === "string" ? rawName.trim().slice(0, 120) || null : null;
  if (!code) return { success: false, message: "This reward link is not valid." };
  if (!phone) return { success: false, message: "Please enter a valid mobile number." };

  const prisma = getPrisma();
  const card = await prisma.rewardCard.findUnique({ where: { code } });
  if (!card || card.status !== "ISSUED" || card.expiresAt < new Date()) {
    return { success: false, message: "This reward is no longer available." };
  }
  if (card.guestId) {
    // Already linked: do not reveal or change whose it is.
    return { success: true, message: "This reward is already saved. Just show this page or your card on your next visit." };
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const guest = await tx.rewardGuest.upsert({
      where: { phone },
      create: { id: randomUUID(), phone, name, visitCount: card.gate, firstVisitAt: card.issuedAt, lastVisitAt: now },
      update: name ? { name } : {},
    });
    if (guest.visitCount < card.gate) {
      await tx.rewardGuest.update({ where: { id: guest.id }, data: { visitCount: card.gate } });
    }
    await tx.rewardCard.updateMany({
      where: { id: card.id, guestId: null },
      data: { guestId: guest.id },
    });
  });

  return {
    success: true,
    message: "Saved. Even if you lose the card, we can find your reward with your mobile number.",
  };
}

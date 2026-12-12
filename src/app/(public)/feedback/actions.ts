"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { isGuestFormRateLimited } from "@/lib/public-enquiry-protection";
import { getPrisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/rewards";

export type FeedbackResult =
  | { success: true; rating: number; reviewUrl: string | null }
  | { success: false; message: string };

function clean(value: FormDataEntryValue | null, max: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}

export async function sendFeedback(formData: FormData): Promise<FeedbackResult> {
  if (clean(formData.get("website"), 200)) return { success: false, message: "Please refresh the page and try again." };
  if (isGuestFormRateLimited(await headers())) return { success: false, message: "Too many attempts. Please wait a few minutes." };
  const rating = Number(clean(formData.get("rating"), 1));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { success: false, message: "Please choose 1 to 5 stars." };
  const comment = clean(formData.get("comment"), 2000) || null;
  const phoneInput = clean(formData.get("phone"), 40);
  const phone = phoneInput ? normalizePhone(phoneInput) : null;
  if (phoneInput && !phone) return { success: false, message: "Please enter a valid mobile number, or leave it blank." };
  const name = clean(formData.get("name"), 120) || null;
  if (rating <= 3 && !phone) return { success: false, message: "Please leave your mobile number so a manager can call you and make it right." };

  const prisma = getPrisma();
  const [venue] = await Promise.all([prisma.venueInformation.findUnique({ where: { id: "default" }, select: { reviewUrl: true } })]);

  await prisma.$transaction(async (tx) => {
    let guestId: string | null = null;
    if (phone) {
      const guest = await tx.guest.upsert({
        where: { phone },
        create: { id: randomUUID(), phone, name, source: "feedback" },
        update: {},
      });
      guestId = guest.id;
    }
    const feedback = await tx.guestFeedback.create({
      data: { id: randomUUID(), guestId, rating, comment, source: clean(formData.get("source"), 40) || "website" },
    });
    if (rating <= 3) {
      await tx.staffTask.create({
        data: {
          id: randomUUID(),
          title: `Call ${name ?? "guest"} back: ${rating}-star visit`,
          details: `${comment ?? "No comment left."} Listen, fix it, invite them back, then log any comp as Guest recovery.`,
          kind: "guest-callback",
          role: "Manager",
          dueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          sourceKey: `guest-callback:${feedback.id}`,
          link: "/admin/feedback",
        },
      });
    }
  });
  return { success: true, rating, reviewUrl: rating === 5 ? venue?.reviewUrl ?? null : null };
}

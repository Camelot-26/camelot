"use server";

import { randomBytes, randomUUID } from "node:crypto";
import QRCode from "qrcode";
import { getAuth } from "@/lib/auth";
import { formatCardCode } from "@/lib/visits";
import { headers } from "next/headers";
import { isGuestFormRateLimited } from "@/lib/public-enquiry-protection";
import { getPrisma } from "@/lib/prisma";
import { normalizePhone, parseMonthDay } from "@/lib/rewards";
import { normalizeCardCode } from "@/lib/visits";
import { issueOffer, newOutbox } from "@/lib/loyalty";

export type FoundingListResult =
  | { success: true; alreadyJoined: boolean; cardNumber: string; name: string; level: string; qrSvg: string; accountEmailSent: boolean; hasAccount: boolean }
  | { success: false; message: string };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function clean(value: FormDataEntryValue | null, max: number) {
  if (typeof value !== "string") return "";
  return value
    .normalize("NFC")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, max);
}

/**
 * Public signup for the Camelot founding list.
 * Creates or updates the guest record (keyed by mobile) and the email subscriber.
 */
export async function joinFoundingList(formData: FormData): Promise<FoundingListResult> {
  // Honeypot field: real visitors never fill it.
  if (clean(formData.get("website"), 200)) {
    return { success: false, message: "Please refresh the page and try again." };
  }
  if (isGuestFormRateLimited(await headers())) {
    return { success: false, message: "Too many attempts. Please wait a few minutes and try again." };
  }

  const name = clean(formData.get("name"), 120);
  const email = clean(formData.get("email"), 254).toLowerCase();
  const phone = normalizePhone(clean(formData.get("phone"), 40));
  const birthday = parseMonthDay(formData.get("birthMonth"), formData.get("birthDay"));
  const anniversary = parseMonthDay(formData.get("anniversaryMonth"), formData.get("anniversaryDay"));
  const referralCode = normalizeCardCode(clean(formData.get("ref"), 20));
  const emailConsent = formData.get("emailConsent") === "on";
  const smsConsent = formData.get("smsConsent") === "on";

  if (!name) return { success: false, message: "Please enter your name." };
  if (!emailPattern.test(email)) return { success: false, message: "Please enter a valid email address." };
  if (!phone) return { success: false, message: "Please enter a valid mobile number." };
  if (birthday === "invalid") return { success: false, message: "Please choose a valid birthday." };
  if (anniversary === "invalid") return { success: false, message: "Please choose a valid anniversary." };

  const now = new Date();
  try {
    const prisma = getPrisma();
    const existingGuest = await prisma.guest.findUnique({ where: { phone } });
    const occasionData = {
      ...(birthday ? { birthMonth: birthday.month, birthDay: birthday.day } : {}),
      ...(anniversary ? { anniversaryMonth: anniversary.month, anniversaryDay: anniversary.day } : {}),
    };
    const consentData =
      emailConsent || smsConsent
        ? {
            ...(emailConsent ? { emailConsent: true } : {}),
            ...(smsConsent ? { smsConsent: true } : {}),
            consentAt: now,
          }
        : {};

    await prisma.$transaction(async (tx) => {
      const referrer = referralCode && !existingGuest
        ? await tx.guest.findUnique({ where: { cardCode: referralCode }, select: { id: true, phone: true } })
        : null;
      const saved = await tx.guest.upsert({
        where: { phone },
        create: {
          id: randomUUID(),
          phone,
          name,
          email,
          source: "opening-list",
          emailConsent,
          smsConsent,
          consentAt: emailConsent || smsConsent ? now : null,
          referredById: referrer && referrer.phone !== phone ? referrer.id : null,
          ...occasionData,
        },
        update: { name, email, ...occasionData, ...consentData },
      });
      // New members get the first visit gift on their card right away.
      // The welcome email mentions it, so it is not emailed separately.
      if (!existingGuest) await issueOffer(tx, saved.id, "first_visit", `first_visit:${saved.id}`, newOutbox());
      await tx.marketingSubscriber.upsert({
        where: { email },
        create: {
          id: randomUUID(),
          name,
          email,
          phone,
          source: "opening-list",
          isSubscribed: emailConsent,
        },
        update: { name, phone, ...(emailConsent ? { isSubscribed: true } : {}) },
      });
      // Keep the existing Opening List screen complete: one entry per email.
      const onList = await tx.openingListEntry.findFirst({ where: { email }, select: { id: true } });
      if (onList) {
        await tx.openingListEntry.update({ where: { id: onList.id }, data: { name, phone } });
      } else {
        await tx.openingListEntry.create({ data: { id: randomUUID(), name, email, phone, partySize: 1, notes: "Website sign-up" } });
      }
    });
    const saved = await prisma.guest.findUnique({ where: { phone }, select: { cardCode: true, level: true } });
    const qrSvg = saved?.cardCode
      ? await QRCode.toString(saved.cardCode, { type: "svg", margin: 1, color: { dark: "#0c0909", light: "#ffffff" } })
      : "";

    // Open their guest account automatically and email a link to set the password.
    // A problem with email never stops the sign-up: the card is already saved.
    let hasAccount = Boolean(await prisma.user.findUnique({ where: { email }, select: { id: true } }));
    let accountEmailSent = false;
    if (!hasAccount) {
      try {
        const auth = getAuth();
        await auth.api.signUpEmail({ body: { name, email, password: randomBytes(24).toString("base64url"), phone } });
        hasAccount = true;
        await auth.api.requestPasswordReset({ body: { email, redirectTo: "/set-password?welcome=1" } });
        accountEmailSent = true;
      } catch (error) {
        console.error("Could not open the rewards account or send the welcome email.", error);
      }
    }
    return {
      success: true,
      alreadyJoined: Boolean(existingGuest),
      cardNumber: formatCardCode(saved?.cardCode),
      name,
      level: saved?.level ?? "MEMBER",
      qrSvg,
      accountEmailSent,
      hasAccount,
    };
  } catch (error) {
    console.error("Could not save founding list signup.", error);
    return { success: false, message: "We could not save your details right now. Please try again later." };
  }
}

"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { isPublicEnquiryRateLimited } from "@/lib/public-enquiry-protection";
import { getPrisma } from "@/lib/prisma";

export type FoundingListResult =
  | { success: true; alreadyJoined: boolean }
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
 * Public signup for the Camelot founding member list.
 * Stored as a MarketingSubscriber with source "founding-list" so it shows up
 * in Admin → Marketing → Subscribers without a schema change.
 */
export async function joinFoundingList(
  formData: FormData,
): Promise<FoundingListResult> {
  // Honeypot field: real visitors never fill it.
  if (clean(formData.get("website"), 200)) {
    return { success: false, message: "Please refresh the page and try again." };
  }
  if (isPublicEnquiryRateLimited(await headers())) {
    return {
      success: false,
      message: "Too many attempts. Please wait a few minutes and try again.",
    };
  }

  const name = clean(formData.get("name"), 120);
  const email = clean(formData.get("email"), 254).toLowerCase();
  const phone = clean(formData.get("phone"), 40) || null;

  if (!name) return { success: false, message: "Please enter your name." };
  if (!emailPattern.test(email)) {
    return { success: false, message: "Please enter a valid email address." };
  }
  if (phone && !/^[+()\d\s.-]{7,40}$/.test(phone)) {
    return { success: false, message: "Please enter a valid phone number." };
  }

  try {
    const prisma = getPrisma();
    const existing = await prisma.marketingSubscriber.findUnique({
      where: { email },
    });
    if (existing) {
      await prisma.marketingSubscriber.update({
        where: { email },
        data: { isSubscribed: true, phone: phone ?? existing.phone },
      });
      return { success: true, alreadyJoined: true };
    }
    await prisma.marketingSubscriber.create({
      data: {
        id: randomUUID(),
        name,
        email,
        phone,
        source: "founding-list",
        isSubscribed: true,
      },
    });
    return { success: true, alreadyJoined: false };
  } catch (error) {
    console.error("Could not save founding list signup.", error);
    return {
      success: false,
      message: "We could not save your details right now. Please try again later.",
    };
  }
}

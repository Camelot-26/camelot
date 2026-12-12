"use server";

import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";

type ActionResult = { success: true } | { success: false; message: string };

export async function saveReservationSettings(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("settings.manage");
  if (typeof value !== "object" || value === null) return { success: false, message: "Enter valid reservation settings." };
  const data = value as Record<string, unknown>;
  const reservationsEnabled = data.reservationsEnabled === true;
  const bookingLeadTimeHours = Number(data.bookingLeadTimeHours);
  const bookingWindowDays = Number(data.bookingWindowDays);
  const maxPartySize = Number(data.maxPartySize);
  const defaultDurationMinutes = Number(data.defaultDurationMinutes);
  if (
    !Number.isInteger(bookingLeadTimeHours) || bookingLeadTimeHours < 0 || bookingLeadTimeHours > 168 ||
    !Number.isInteger(bookingWindowDays) || bookingWindowDays < 1 || bookingWindowDays > 365 ||
    !Number.isInteger(maxPartySize) || maxPartySize < 1 || maxPartySize > 100 ||
    !Number.isInteger(defaultDurationMinutes) || defaultDurationMinutes < 15 || defaultDurationMinutes > 1440
  ) {
    return { success: false, message: "Enter valid reservation limits and durations." };
  }
  await getPrisma().reservationSettings.upsert({
    where: { id: "default" },
    create: { id: "default", reservationsEnabled, bookingLeadTimeHours, bookingWindowDays, maxPartySize, defaultDurationMinutes },
    update: { reservationsEnabled, bookingLeadTimeHours, bookingWindowDays, maxPartySize, defaultDurationMinutes },
  });
  revalidatePath("/admin/settings/reservation");
  revalidatePath("/admin/settings");
  return { success: true };
}

export async function saveVenueInformation(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("settings.manage");
  if (typeof value !== "object" || value === null) return { success: false, message: "Enter valid venue information." };
  const data = value as Record<string, unknown>;
  const name = typeof data.name === "string" ? data.name.trim().slice(0, 120) : "";
  const address = typeof data.address === "string" ? data.address.trim().slice(0, 500) : "";
  if (!name || !address) return { success: false, message: "Venue name and address are required." };
  const phone = typeof data.phone === "string" ? data.phone.trim().slice(0, 40) : null;
  const email = typeof data.email === "string" ? data.email.trim().slice(0, 180) : null;
  const description = typeof data.description === "string" ? data.description.trim().slice(0, 5000) : "";
  const openingHours = typeof data.openingHours === "string" ? data.openingHours.trim().slice(0, 2000) : "";
  const reviewUrl = typeof data.reviewUrl === "string" && data.reviewUrl.trim() ? data.reviewUrl.trim().slice(0, 500) : null;
  if (reviewUrl && !/^https:\/\//.test(reviewUrl)) return { success: false, message: "Review link must start with https://" };
  await getPrisma().venueInformation.upsert({
    where: { id: "default" },
    create: { id: "default", name, address, phone, email, description, openingHours, reviewUrl },
    update: { name, address, phone, email, description, openingHours, reviewUrl },
  });
  revalidatePath("/admin/settings/venue");
  revalidatePath("/admin/settings");
  return { success: true };
}

export async function saveNotificationSettings(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("settings.manage");
  if (typeof value !== "object" || value === null) {
    return { success: false, message: "Enter valid notification settings." };
  }
  const data = value as Record<string, unknown>;
  const notificationSettings = {
    bookingNotifications: data.bookingNotifications === true,
    enquiryNotifications: data.enquiryNotifications === true,
    eventNotifications: data.eventNotifications === true,
    followupNotifications: data.followupNotifications === true,
    emailNotifications: data.emailNotifications === true,
  };
  await getPrisma().notificationSettings.upsert({
    where: { id: "default" },
    create: { id: "default", ...notificationSettings },
    update: notificationSettings,
  });
  revalidatePath("/admin/settings/notifications");
  revalidatePath("/admin/settings");
  return { success: true };
}

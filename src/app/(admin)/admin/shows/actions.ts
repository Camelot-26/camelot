"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";
import { SHOW_CATEGORIES, SHOW_IMAGES } from "@/lib/shows";
import { venueDateTime } from "@/lib/tasks";

export type ShowResult = { success: true; message: string } | { success: false; message: string };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function text(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}
function localDateTime(value: unknown) {
  const raw = text(value, 16);
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})$/.exec(raw);
  return match ? venueDateTime(match[1], match[2]) : null;
}

export async function saveShow(value: unknown): Promise<ShowResult> {
  await requireAdminPermission("events.manage");
  if (!record(value)) return { success: false, message: "Enter the show." };
  const title = text(value.title, 140);
  const category = text(value.category, 60);
  const description = text(value.description, 3000);
  const startsAt = localDateTime(value.startsAt);
  const presaleAt = text(value.presaleAt, 16) ? localDateTime(value.presaleAt) : null;
  const onSaleAt = text(value.onSaleAt, 16) ? localDateTime(value.onSaleAt) : null;
  const capacityText = text(value.capacity, 6);
  const capacity = capacityText ? Number(capacityText) : null;
  const image = text(value.image, 120) || null;
  const status = text(value.status, 20) || "DRAFT";
  const repeatWeeks = Math.min(Math.max(Number(text(value.repeatWeeks, 2) || 1), 1), 12);

  if (!title || !description) return { success: false, message: "Enter a title and a description." };
  if (!(SHOW_CATEGORIES as readonly string[]).includes(category)) return { success: false, message: "Choose a category." };
  if (!startsAt) return { success: false, message: "Enter the date and start time." };
  if (text(value.presaleAt, 16) && !presaleAt) return { success: false, message: "Enter a valid member presale time." };
  if (text(value.onSaleAt, 16) && !onSaleAt) return { success: false, message: "Enter a valid public on-sale time." };
  if (presaleAt && onSaleAt && presaleAt > onSaleAt) return { success: false, message: "Member presale must start before public sale." };
  if ((presaleAt && presaleAt >= startsAt) || (onSaleAt && onSaleAt >= startsAt)) return { success: false, message: "Sales must open before the show starts." };
  if (capacity !== null && (!Number.isInteger(capacity) || capacity < 1 || capacity > 2000)) return { success: false, message: "Capacity must be a whole number of seats." };
  if (image && !SHOW_IMAGES.some((item) => item.path === image)) return { success: false, message: "Choose an image from the list." };
  if (!["DRAFT", "PUBLISHED", "CANCELLED"].includes(status)) return { success: false, message: "Choose a status." };

  const session = await getAuth().api.getSession({ headers: await headers() });
  const prisma = getPrisma();
  const data = { title, category, description, startsAt, priceNote: text(value.priceNote, 80) || null, image, capacity, presaleAt, onSaleAt, status };
  const id = text(value.id, 64);
  if (id) {
    await prisma.show.update({ where: { id }, data });
    revalidatePath("/admin/shows");
    revalidatePath("/whats-on");
    return { success: true, message: "Show saved." };
  }
  const week = 7 * 24 * 60 * 60 * 1000;
  const shift = (date: Date | null, weeks: number) => (date ? new Date(date.getTime() + weeks * week) : null);
  await prisma.show.createMany({
    data: Array.from({ length: repeatWeeks }, (_, index) => ({
      id: randomUUID(),
      ...data,
      startsAt: shift(startsAt, index) as Date,
      presaleAt: shift(presaleAt, index),
      onSaleAt: shift(onSaleAt, index),
      createdByName: session?.user.name ?? null,
    })),
  });
  revalidatePath("/admin/shows");
  revalidatePath("/whats-on");
  return { success: true, message: repeatWeeks > 1 ? `${repeatWeeks} weekly shows created.` : "Show created." };
}

export async function setSeatRequestStatus(value: unknown): Promise<ShowResult> {
  await requireAdminPermission("events.manage");
  if (!record(value) || typeof value.id !== "string") return { success: false, message: "Select a request." };
  const status = text(value.status, 20);
  if (!["REQUESTED", "CONFIRMED", "DECLINED"].includes(status)) return { success: false, message: "Choose a status." };
  await getPrisma().seatRequest.updateMany({ where: { id: value.id }, data: { status } });
  revalidatePath("/admin/shows");
  return { success: true, message: "Request updated." };
}

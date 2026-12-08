"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";

type ActionResult = { success: true } | { success: false; message: string };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function text(value: unknown, field: string, max: number) {
  if (typeof value !== "string") return null;
  const result = value.trim();
  if (!result || result.length > max) return null;
  return result;
}

export async function saveOpeningEntry(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("marketing.manage");
  if (!record(value)) return { success: false, message: "Enter valid opening list details." };
  const name = text(value.name, "name", 120);
  const email = text(value.email, "email", 180);
  if (!name || !email) return { success: false, message: "Name and email are required." };
  const partySize = typeof value.partySize === "number" ? value.partySize : Number(value.partySize);
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 100) {
    return { success: false, message: "Enter a valid party size." };
  }
  const status = typeof value.status === "string" ? value.status.trim() : "WAITING";
  const phone = typeof value.phone === "string" ? value.phone.trim().slice(0, 40) : null;
  const notes = typeof value.notes === "string" ? value.notes.trim().slice(0, 2000) : null;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const prisma = getPrisma();
  if (id) {
    await prisma.openingListEntry.update({ where: { id }, data: { name, email, phone, partySize, status, notes } });
  } else {
    await prisma.openingListEntry.create({ data: { id: randomUUID(), name, email, phone, partySize, status, notes } });
  }
  revalidatePath("/admin/marketing/opening-list");
  return { success: true };
}

export async function deleteOpeningEntry(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("marketing.manage");
  if (!record(value) || typeof value.id !== "string" || !value.id) return { success: false, message: "Select a valid entry." };
  await getPrisma().openingListEntry.delete({ where: { id: value.id } });
  revalidatePath("/admin/marketing/opening-list");
  return { success: true };
}

export async function saveSubscriber(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("marketing.manage");
  if (!record(value)) return { success: false, message: "Enter valid subscriber details." };
  const name = text(value.name, "name", 120);
  const email = text(value.email, "email", 180);
  if (!name || !email) return { success: false, message: "Name and email are required." };
  const phone = typeof value.phone === "string" ? value.phone.trim().slice(0, 40) : null;
  const source = typeof value.source === "string" ? value.source.trim().slice(0, 80) : "admin";
  const isSubscribed = value.isSubscribed !== false;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const prisma = getPrisma();
  try {
    if (id) {
      await prisma.marketingSubscriber.update({ where: { id }, data: { name, email, phone, source, isSubscribed } });
    } else {
      await prisma.marketingSubscriber.create({ data: { id: randomUUID(), name, email, phone, source, isSubscribed } });
    }
  } catch {
    return { success: false, message: "A subscriber with this email already exists." };
  }
  revalidatePath("/admin/marketing/subscribers");
  return { success: true };
}

export async function deleteSubscriber(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("marketing.manage");
  if (!record(value) || typeof value.id !== "string" || !value.id) return { success: false, message: "Select a valid subscriber." };
  await getPrisma().marketingSubscriber.delete({ where: { id: value.id } });
  revalidatePath("/admin/marketing/subscribers");
  return { success: true };
}

export async function saveAnnouncement(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("marketing.manage");
  if (!record(value)) return { success: false, message: "Enter valid announcement details." };
  const title = text(value.title, "title", 160);
  const content = typeof value.content === "string" ? value.content.trim().slice(0, 10000) : "";
  if (!title || !content) return { success: false, message: "Title and content are required." };
  const isPublished = value.isPublished === true;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  const prisma = getPrisma();
  if (id) {
    const existing = await prisma.marketingAnnouncement.findUnique({ where: { id } });
    await prisma.marketingAnnouncement.update({
      where: { id },
      data: { title, content, isPublished, publishedAt: isPublished ? (existing?.publishedAt ?? new Date()) : null },
    });
  } else {
    await prisma.marketingAnnouncement.create({
      data: { id: randomUUID(), title, content, isPublished, publishedAt: isPublished ? new Date() : null },
    });
  }
  revalidatePath("/admin/marketing/announcements");
  return { success: true };
}

export async function deleteAnnouncement(value: unknown): Promise<ActionResult> {
  await requireAdminPermission("marketing.manage");
  if (!record(value) || typeof value.id !== "string" || !value.id) return { success: false, message: "Select a valid announcement." };
  await getPrisma().marketingAnnouncement.delete({ where: { id: value.id } });
  revalidatePath("/admin/marketing/announcements");
  return { success: true };
}

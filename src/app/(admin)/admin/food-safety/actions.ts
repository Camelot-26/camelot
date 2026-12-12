"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";
import { decodePhoto, photoRecord } from "@/lib/proof-photo";
import { normalizePhone } from "@/lib/rewards";
import { COMP_REASONS, TEMP_LIMITS, isTempInRange, type TempKind } from "@/lib/food-safety";

export type SafetyResult = { success: true; message: string } | { success: false; message: string };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function text(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}
function number(value: unknown) {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").trim());
  return String(value ?? "").trim() === "" || !Number.isFinite(parsed) ? null : parsed;
}
async function staff() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user.name ?? null;
}
const HOUR = 60 * 60 * 1000;

export async function logDelivery(value: unknown): Promise<SafetyResult> {
  await requireAdminPermission("foodSafety.manage");
  if (!record(value)) return { success: false, message: "Enter the delivery." };
  const supplier = text(value.supplier, 120);
  const items = text(value.items, 2000);
  const status = text(value.status, 20);
  const coldTempF = number(value.coldTempF);
  const frozenOk = value.frozenOk === "yes" ? true : value.frozenOk === "no" ? false : null;
  const rejectReason = text(value.rejectReason, 1000) || null;
  if (!supplier || !items) return { success: false, message: "Enter the supplier and what was delivered." };
  if (!["ACCEPTED", "PARTIAL", "REJECTED"].includes(status)) return { success: false, message: "Choose accepted, partly rejected or rejected." };
  if (coldTempF !== null && (coldTempF < -40 || coldTempF > 212)) return { success: false, message: "Enter the probe reading in °F." };
  const tooWarm = coldTempF !== null && coldTempF > TEMP_LIMITS.cold.max;
  if ((tooWarm || frozenOk === false) && status === "ACCEPTED") {
    return { success: false, message: "Cold items above 41°F or thawed frozen items cannot be accepted. Reject them." };
  }
  if (status !== "ACCEPTED" && !rejectReason) return { success: false, message: "Say what was rejected and why." };
  const photo = decodePhoto(value.photo);
  if (photo === "invalid") return { success: false, message: "The photo could not be read. Take it again." };
  if (coldTempF !== null && !photo) return { success: false, message: "Add a photo of the probe reading." };

  const name = await staff();
  const prisma = getPrisma();
  const invoiceNumber = text(value.invoiceNumber, 80) || null;
  await prisma.$transaction(async (tx) => {
    let photoId: string | null = null;
    if (photo) {
      const created = await tx.proofPhoto.create({ data: photoRecord(photo, name) });
      photoId = created.id;
    }
    const delivery = await tx.deliveryLog.create({
      data: {
        id: randomUUID(), supplier, invoiceNumber, items, coldTempF, frozenOk,
        lotAndDates: text(value.lotAndDates, 2000) || null, status, rejectReason, photoId, receivedByName: name,
      },
    });
    if (status !== "ACCEPTED") {
      await tx.staffTask.create({
        data: {
          id: randomUUID(),
          title: `Get credit from ${supplier}${invoiceNumber ? ` for invoice ${invoiceNumber}` : ""}`,
          details: `Rejected at delivery: ${rejectReason}`,
          kind: "vendor-credit",
          role: "Manager",
          dueAt: new Date(Date.now() + 24 * HOUR),
          sourceKey: `vendor-credit:${delivery.id}`,
          link: "/admin/food-safety",
          createdByName: name,
        },
      });
    }
  });
  revalidatePath("/admin/food-safety");
  return { success: true, message: status === "ACCEPTED" ? "Delivery recorded." : "Delivery recorded. A task to get the credit was created for the manager." };
}

export async function logTemperature(value: unknown): Promise<SafetyResult> {
  await requireAdminPermission("foodSafety.manage");
  if (!record(value)) return { success: false, message: "Enter the reading." };
  const unit = text(value.unit, 80);
  const kind = text(value.kind, 10) as TempKind;
  const tempF = number(value.tempF);
  if (!unit) return { success: false, message: "Choose the unit." };
  if (!(kind in TEMP_LIMITS)) return { success: false, message: "Choose cold, frozen or hot." };
  if (tempF === null || tempF < -40 || tempF > 250) return { success: false, message: "Enter the reading in °F." };
  const inRange = isTempInRange(kind, tempF);
  const correctiveAction = text(value.correctiveAction, 1000) || null;
  if (!inRange && !correctiveAction) {
    return { success: false, message: `Out of range (${TEMP_LIMITS[kind].label}). Write what you did about it.` };
  }
  const photo = decodePhoto(value.photo);
  if (photo === "invalid") return { success: false, message: "The photo could not be read. Take it again." };
  const name = await staff();
  await getPrisma().$transaction(async (tx) => {
    let photoId: string | null = null;
    if (photo) photoId = (await tx.proofPhoto.create({ data: photoRecord(photo, name) })).id;
    const log = await tx.temperatureLog.create({
      data: { id: randomUUID(), unit, kind, tempF, inRange, correctiveAction, photoId, recordedByName: name },
    });
    if (!inRange) {
      await tx.staffTask.create({
        data: {
          id: randomUUID(),
          title: `Re-check ${unit}: was ${tempF}°F`,
          details: `Out of range (${TEMP_LIMITS[kind].label}). Action taken: ${correctiveAction}. Re-check within 1 hour and record it.`,
          kind: "temp-recheck",
          role: "Manager",
          dueAt: new Date(Date.now() + HOUR),
          sourceKey: `temp-recheck:${log.id}`,
          link: "/admin/food-safety",
          createdByName: name,
        },
      });
    }
  });
  revalidatePath("/admin/food-safety");
  return { success: true, message: inRange ? "Reading recorded." : "Out-of-range reading recorded. A 1-hour re-check task was created." };
}

export async function logComp(value: unknown): Promise<SafetyResult> {
  await requireAdminPermission("comps.manage");
  if (!record(value)) return { success: false, message: "Enter the comp." };
  const item = text(value.item, 160);
  const amount = number(value.amount);
  const reason = text(value.reason, 60);
  if (!item) return { success: false, message: "Enter what was comped." };
  if (amount === null || amount <= 0 || amount > 10000) return { success: false, message: "Enter the menu price in dollars." };
  if (!(COMP_REASONS as readonly string[]).includes(reason)) return { success: false, message: "Choose a reason." };
  const details = text(value.details, 1000) || null;
  if (reason === "Guest recovery" && !details) return { success: false, message: "For guest recovery, write what went wrong." };
  const phoneInput = text(value.guestPhone, 40);
  const guestPhone = phoneInput ? normalizePhone(phoneInput) : null;
  if (phoneInput && !guestPhone) return { success: false, message: "Enter a valid guest phone or leave it blank." };
  await getPrisma().compLog.create({
    data: { id: randomUUID(), item, amount, reason, details, guestPhone, approvedByName: await staff() },
  });
  revalidatePath("/admin/food-safety");
  return { success: true, message: "Comp recorded." };
}

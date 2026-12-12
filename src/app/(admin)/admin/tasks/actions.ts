"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";
import { isStaffRole, venueDateTime } from "@/lib/tasks";
import { trainingBlocker } from "@/lib/training";
import { venueToday } from "@/lib/tonight";

export type TaskActionResult = { success: true; message: string } | { success: false; message: string };

const MAX_PHOTO_BYTES = 600 * 1024;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function text(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}
async function staffName() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return { id: session?.user.id ?? null, name: session?.user.name ?? null };
}

/** Photo arrives from the browser as a compressed JPEG data URL. */
function decodePhoto(value: unknown) {
  if (typeof value !== "string" || !value) return null;
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match) return "invalid" as const;
  const data = Buffer.from(match[1], "base64");
  if (data.length < 100 || data.length > MAX_PHOTO_BYTES) return "invalid" as const;
  if (data[0] !== 0xff || data[1] !== 0xd8) return "invalid" as const; // JPEG signature
  return data;
}

export async function completeTask(value: unknown): Promise<TaskActionResult> {
  await requireAdminPermission("tasks.manage");
  if (!record(value) || typeof value.id !== "string") return { success: false, message: "Select a task." };
  const prisma = getPrisma();
  const task = await prisma.staffTask.findUnique({ where: { id: value.id } });
  if (!task || task.status !== "OPEN") return { success: false, message: "This task is already closed." };

  const photo = decodePhoto(value.photo);
  if (photo === "invalid") return { success: false, message: "The photo could not be read. Take it again." };
  if (task.requiresPhoto && !photo) return { success: false, message: "This task needs a photo as proof." };
  const note = text(value.note, 1000) || null;
  const staff = await staffName();
  const blocker = await trainingBlocker(staff.id);
  if (blocker) return { success: false, message: blocker };

  await prisma.$transaction(async (tx) => {
    let photoId: string | null = null;
    if (photo) {
      photoId = randomUUID();
      await tx.proofPhoto.create({
        data: { id: photoId, mimeType: "image/jpeg", data: photo, sizeBytes: photo.length, takenByName: staff.name },
      });
    }
    const updated = await tx.staffTask.updateMany({
      where: { id: task.id, status: "OPEN" },
      data: {
        status: "DONE",
        completedAt: new Date(),
        completedById: staff.id,
        completedByName: staff.name,
        completionNote: note,
        photoId,
      },
    });
    if (updated.count !== 1) throw new Error("ALREADY_DONE");
  });
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/dashboard");
  return { success: true, message: `Done: ${task.title}` };
}

export async function cancelTask(value: unknown): Promise<TaskActionResult> {
  await requireAdminPermission("tasks.manage");
  if (!record(value) || typeof value.id !== "string") return { success: false, message: "Select a task." };
  const reason = text(value.reason, 500);
  if (!reason) return { success: false, message: "Give a reason for cancelling." };
  const staff = await staffName();
  const updated = await getPrisma().staffTask.updateMany({
    where: { id: value.id, status: "OPEN" },
    data: { status: "CANCELLED", completedAt: new Date(), completedById: staff.id, completedByName: staff.name, completionNote: `Cancelled: ${reason}` },
  });
  revalidatePath("/admin/tasks");
  return updated.count ? { success: true, message: "Task cancelled." } : { success: false, message: "Only open tasks can be cancelled." };
}

export async function addTask(value: unknown): Promise<TaskActionResult> {
  await requireAdminPermission("tasks.manage");
  if (!record(value)) return { success: false, message: "Enter the task." };
  const title = text(value.title, 200);
  if (!title) return { success: false, message: "Describe the task." };
  if (!isStaffRole(value.role)) return { success: false, message: "Choose who it is for." };
  const date = text(value.dueDate, 10) || venueToday().iso;
  const time = text(value.dueTime, 5) || "17:00";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { success: false, message: "Enter a valid due date and time." };
  const staff = await staffName();
  await getPrisma().staffTask.create({
    data: {
      id: randomUUID(),
      title,
      details: text(value.details, 1000) || null,
      kind: "manual",
      role: value.role,
      dueAt: venueDateTime(date, time),
      requiresPhoto: value.requiresPhoto === true || value.requiresPhoto === "on",
      createdByName: staff.name,
    },
  });
  revalidatePath("/admin/tasks");
  return { success: true, message: "Task added." };
}

export async function saveChecklistItem(value: unknown): Promise<TaskActionResult> {
  await requireAdminPermission("tasks.manage");
  if (!record(value)) return { success: false, message: "Enter the item." };
  const templateId = text(value.templateId, 64);
  const label = text(value.label, 200);
  if (!templateId || !label) return { success: false, message: "Choose a checklist and describe the item." };
  const prisma = getPrisma();
  const count = await prisma.checklistTemplateItem.count({ where: { templateId } });
  await prisma.checklistTemplateItem.create({
    data: { id: randomUUID(), templateId, label, requiresPhoto: value.requiresPhoto === true || value.requiresPhoto === "on", sortOrder: count + 1 },
  });
  revalidatePath("/admin/tasks");
  return { success: true, message: "Checklist item added. It appears from the next day's list." };
}

export async function deleteChecklistItem(value: unknown): Promise<TaskActionResult> {
  await requireAdminPermission("tasks.manage");
  if (!record(value) || typeof value.id !== "string") return { success: false, message: "Select an item." };
  await getPrisma().checklistTemplateItem.deleteMany({ where: { id: value.id } });
  revalidatePath("/admin/tasks");
  return { success: true, message: "Checklist item removed." };
}

export async function saveChecklist(value: unknown): Promise<TaskActionResult> {
  await requireAdminPermission("tasks.manage");
  if (!record(value)) return { success: false, message: "Enter the checklist." };
  const name = text(value.name, 80);
  const dueTime = text(value.dueTime, 5);
  if (!name || !/^\d{2}:\d{2}$/.test(dueTime)) return { success: false, message: "Enter a name and a due time." };
  if (!isStaffRole(value.role)) return { success: false, message: "Choose who it is for." };
  const id = text(value.id, 64);
  const prisma = getPrisma();
  if (id) {
    await prisma.checklistTemplate.update({ where: { id }, data: { name, dueTime, role: value.role, isActive: value.isActive !== false } });
  } else {
    await prisma.checklistTemplate.create({ data: { id: randomUUID(), name, dueTime, role: value.role, sortOrder: (await prisma.checklistTemplate.count()) + 1 } });
  }
  revalidatePath("/admin/tasks");
  return { success: true, message: "Checklist saved." };
}

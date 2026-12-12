"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";
import { isStaffRole, STAFF_ROLES } from "@/lib/tasks";

export type TrainingResult = { success: true; message: string } | { success: false; message: string };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function text(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}
async function currentUser() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session ? { id: session.user.id, name: session.user.name } : null;
}

/** "I have read this and will follow it" — records the signer, the version and the time. */
export async function signSop(value: unknown): Promise<TrainingResult> {
  await requireAdminPermission("dashboard.view");
  const user = await currentUser();
  if (!user || !record(value) || typeof value.id !== "string") return { success: false, message: "Select a document." };
  const prisma = getPrisma();
  const sop = await prisma.sop.findUnique({ where: { id: value.id } });
  if (!sop || !sop.isActive) return { success: false, message: "This document is no longer active." };
  await prisma.sopAcknowledgement.upsert({
    where: { sopId_userId_version: { sopId: sop.id, userId: user.id, version: sop.version } },
    create: { id: randomUUID(), sopId: sop.id, userId: user.id, userName: user.name, version: sop.version },
    update: {},
  });
  revalidatePath("/admin/training");
  return { success: true, message: `Signed: ${sop.title}` };
}

/** Create or edit. Editing the content creates a new version that everyone must sign again. */
export async function saveSop(value: unknown): Promise<TrainingResult> {
  await requireAdminPermission("training.manage");
  const user = await currentUser();
  if (!record(value)) return { success: false, message: "Enter the document." };
  const title = text(value.title, 160);
  const category = text(value.category, 60) || "Procedure";
  const summary = text(value.summary, 1000) || null;
  const steps = (typeof value.steps === "string" ? value.steps : "")
    .split("\n")
    .map((line) => line.replace(/^\s*(\d+[.)]|[-*•])\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 40)
    .map((line) => line.slice(0, 500));
  const roles = Array.isArray(value.roles) ? value.roles.filter(isStaffRole) : [];
  const videoUrl = text(value.videoUrl, 500) || null;
  if (!title) return { success: false, message: "Enter a title." };
  if (!steps.length) return { success: false, message: "Enter at least one step, one per line." };
  if (!roles.length) return { success: false, message: "Choose at least one role." };
  if (videoUrl && !/^https:\/\//.test(videoUrl)) return { success: false, message: "Video link must start with https://" };

  const prisma = getPrisma();
  const id = text(value.id, 64);
  const data = { title, category, summary, steps, roles, videoUrl, isPolicy: value.isPolicy === true, updatedByName: user?.name ?? null };
  if (id) {
    const existing = await prisma.sop.findUnique({ where: { id } });
    if (!existing) return { success: false, message: "Document not found." };
    const contentChanged =
      existing.title !== title ||
      existing.summary !== summary ||
      existing.steps.join("\n") !== steps.join("\n") ||
      existing.isPolicy !== data.isPolicy;
    await prisma.sop.update({ where: { id }, data: { ...data, version: contentChanged ? existing.version + 1 : existing.version } });
    revalidatePath("/admin/training");
    return { success: true, message: contentChanged ? "Saved as a new version. Staff must sign it again." : "Saved." };
  }
  await prisma.sop.create({ data: { id: randomUUID(), ...data } });
  revalidatePath("/admin/training");
  return { success: true, message: "Document created." };
}

export async function archiveSop(value: unknown): Promise<TrainingResult> {
  await requireAdminPermission("training.manage");
  if (!record(value) || typeof value.id !== "string") return { success: false, message: "Select a document." };
  await getPrisma().sop.updateMany({ where: { id: value.id }, data: { isActive: false } });
  revalidatePath("/admin/training");
  return { success: true, message: "Document archived." };
}

export async function setStaffRole(value: unknown): Promise<TrainingResult> {
  await requireAdminPermission("training.manage");
  if (!record(value) || typeof value.userId !== "string") return { success: false, message: "Select a person." };
  const prisma = getPrisma();
  if (value.role === "" || value.role === null) {
    await prisma.staffProfile.deleteMany({ where: { userId: value.userId } });
  } else if (isStaffRole(value.role)) {
    await prisma.staffProfile.upsert({
      where: { userId: value.userId },
      create: { id: randomUUID(), userId: value.userId, staffRole: value.role },
      update: { staffRole: value.role },
    });
  } else {
    return { success: false, message: `Choose one of: ${STAFF_ROLES.join(", ")}.` };
  }
  revalidatePath("/admin/training");
  return { success: true, message: "Role updated." };
}

"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";

export async function markFeedbackHandled(value: unknown): Promise<{ success: boolean; message: string }> {
  await requireAdminPermission("marketing.manage");
  if (typeof value !== "object" || value === null) return { success: false, message: "Select feedback." };
  const data = value as Record<string, unknown>;
  const id = typeof data.id === "string" ? data.id : "";
  const note = typeof data.note === "string" ? data.note.trim().slice(0, 1000) : "";
  if (!id) return { success: false, message: "Select feedback." };
  if (!note) return { success: false, message: "Write what was done." };
  const session = await getAuth().api.getSession({ headers: await headers() });
  const prisma = getPrisma();
  const now = new Date();
  await prisma.$transaction([
    prisma.guestFeedback.updateMany({
      where: { id, status: "NEW" },
      data: { status: "HANDLED", handledByName: session?.user.name ?? null, handledNote: note, handledAt: now },
    }),
    prisma.staffTask.updateMany({
      where: { sourceKey: `guest-callback:${id}`, status: "OPEN" },
      data: { status: "DONE", completedAt: now, completedById: session?.user.id ?? null, completedByName: session?.user.name ?? null, completionNote: note },
    }),
  ]);
  revalidatePath("/admin/feedback");
  revalidatePath("/admin/tasks");
  return { success: true, message: "Marked as handled." };
}

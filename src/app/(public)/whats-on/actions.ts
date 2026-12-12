"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { isGuestFormRateLimited } from "@/lib/public-enquiry-protection";
import { getPrisma } from "@/lib/prisma";
import { normalizePhone } from "@/lib/rewards";
import { saleState } from "@/lib/shows";

export type SeatResult = { success: true; message: string } | { success: false; message: string };

function clean(value: FormDataEntryValue | null, max: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}

export async function requestSeats(formData: FormData): Promise<SeatResult> {
  if (clean(formData.get("website"), 200)) return { success: false, message: "Please refresh the page and try again." };
  if (isGuestFormRateLimited(await headers())) return { success: false, message: "Too many attempts. Please wait a few minutes." };
  const showId = clean(formData.get("showId"), 64);
  const name = clean(formData.get("name"), 120);
  const phone = normalizePhone(clean(formData.get("phone"), 40));
  const email = clean(formData.get("email"), 254).toLowerCase() || null;
  const partySize = Number(clean(formData.get("partySize"), 3));
  if (!name) return { success: false, message: "Please enter your name." };
  if (!phone) return { success: false, message: "Please enter a valid mobile number." };
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 12) return { success: false, message: "Party size must be 1 to 12. For larger groups, use Private Events." };

  const prisma = getPrisma();
  const show = await prisma.show.findUnique({ where: { id: showId } });
  if (!show || show.status !== "PUBLISHED") return { success: false, message: "This show is not available." };
  const existingGuest = await prisma.guest.findUnique({ where: { phone } });
  const taken = await prisma.seatRequest.aggregate({ where: { showId, status: { not: "DECLINED" } }, _sum: { partySize: true } });
  const seatsTaken = taken._sum.partySize ?? 0;
  const state = saleState(show, seatsTaken);
  const isMember = Boolean(existingGuest);

  if (state === "past") return { success: false, message: "This show has already started." };
  if (state === "full") return { success: false, message: "This show is full." };
  if (state === "not-yet") return { success: false, message: "Seat requests for this show are not open yet." };
  if (state === "members" && !isMember) {
    return { success: false, message: "Right now only members can request seats. Join the founding list on our home page to get early access next time." };
  }
  if (show.capacity !== null && seatsTaken + partySize > show.capacity) {
    return { success: false, message: `Only ${show.capacity - seatsTaken} seats left. Please choose a smaller party.` };
  }

  await prisma.$transaction(async (tx) => {
    const guest = await tx.guest.upsert({
      where: { phone },
      create: { id: randomUUID(), phone, name, email, source: "show-request" },
      update: { ...(email ? { email } : {}), ...(existingGuest?.name ? {} : { name }) },
    });
    await tx.seatRequest.upsert({
      where: { showId_guestId: { showId, guestId: guest.id } },
      create: { id: randomUUID(), showId, guestId: guest.id, partySize, isMember, notes: clean(formData.get("notes"), 500) || null },
      update: { partySize, status: "REQUESTED" },
    });
  });
  revalidatePath("/whats-on");
  return { success: true, message: "Request received. We will text you to confirm your seats." };
}

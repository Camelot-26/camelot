"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getCustomerBookingUser } from "@/lib/customer-booking";
import { getPrisma } from "@/lib/prisma";
import { normalizePhone, parseMonthDay } from "@/lib/rewards";

/** A signed-in guest saves their birthday and anniversary to their guest record. */
export async function saveMyOccasions(formData: FormData): Promise<{ success: boolean; message: string }> {
  const customer = await getCustomerBookingUser();
  if (!customer) return { success: false, message: "Please sign in again." };
  const phone = normalizePhone(customer.phone ?? "");
  if (!phone) return { success: false, message: "Add your mobile number in My Profile first." };
  const birthday = parseMonthDay(formData.get("birthMonth"), formData.get("birthDay"));
  const anniversary = parseMonthDay(formData.get("anniversaryMonth"), formData.get("anniversaryDay"));
  if (birthday === "invalid" || anniversary === "invalid") return { success: false, message: "Please choose a full, valid date." };
  const data = {
    birthMonth: birthday?.month ?? null,
    birthDay: birthday?.day ?? null,
    anniversaryMonth: anniversary?.month ?? null,
    anniversaryDay: anniversary?.day ?? null,
  };
  await getPrisma().guest.upsert({
    where: { phone },
    create: { id: randomUUID(), phone, name: customer.name, email: customer.email, source: "account", ...data },
    update: { ...data, email: customer.email },
  });
  revalidatePath("/customer/rewards");
  return { success: true, message: "Saved. We will remember your special days." };
}

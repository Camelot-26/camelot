"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { EnquiryPriority, EnquiryStatus } from "@/generated/prisma/client";
import { getAuth } from "@/lib/auth";
import { isPublicEnquiryType } from "@/lib/enquiry-constants";
import { isPublicEnquiryRateLimited } from "@/lib/public-enquiry-protection";
import { getPrisma } from "@/lib/prisma";
import { verifyTurnstileToken } from "@/lib/turnstile";

type PublicEnquiryField =
  | "fullName"
  | "email"
  | "phone"
  | "enquiryType"
  | "subject"
  | "message";
type PublicEnquiryErrors = Partial<Record<PublicEnquiryField, string>>;

type ContactSubmissionResult =
  | { success: true; enquiryNumber: string; customerLinked: boolean }
  | { success: false; message: string; errors?: PublicEnquiryErrors };

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : null;
}

function cleanText(value: string) {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
}

function invalid(fields: PublicEnquiryErrors): ContactSubmissionResult {
  return {
    success: false,
    message: "Please review the highlighted fields and try again.",
    errors: fields,
  };
}

export async function submitPublicEnquiry(
  formData: FormData,
): Promise<ContactSubmissionResult> {
  if (readText(formData, "website")?.trim()) {
    return {
      success: false,
      message: "We could not verify this message. Please refresh and try again.",
    };
  }
  const requestHeaders = await headers();
  if (isPublicEnquiryRateLimited(requestHeaders)) {
    return {
      success: false,
      message: "Too many submissions. Please wait a while before trying again.",
    };
  }
  const captchaToken = readText(formData, "captchaToken")?.trim();
  const captchaConfigured = Boolean(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() &&
      process.env.TURNSTILE_SECRET_KEY?.trim(),
  );
  if (captchaConfigured && !captchaToken) {
    return {
      success: false,
      message: "Please complete the CAPTCHA verification and try again.",
    };
  }
  if (captchaConfigured) {
    try {
      if (!(await verifyTurnstileToken(captchaToken!))) {
        return {
          success: false,
          message: "CAPTCHA verification failed or expired. Please try again.",
        };
      }
    } catch (error) {
      console.error("Could not verify the public enquiry CAPTCHA.", error);
      return {
        success: false,
        message: "CAPTCHA verification is temporarily unavailable. Please try again later.",
      };
    }
  }

  const values = {
    fullName: readText(formData, "fullName"),
    email: readText(formData, "email"),
    phone: readText(formData, "phone"),
    enquiryType: readText(formData, "enquiryType"),
    subject: readText(formData, "subject"),
    message: readText(formData, "message"),
  };
  const errors: PublicEnquiryErrors = {};
  for (const [field, value] of Object.entries(values) as [
    PublicEnquiryField,
    string | null,
  ][]) {
    if (value === null) {
      errors[field] = "This field is required.";
    }
  }
  if (Object.keys(errors).length) return invalid(errors);

  const fullName = cleanText(values.fullName!);
  const email = cleanText(values.email!).toLowerCase();
  const phone = cleanText(values.phone!);
  const enquiryType = cleanText(values.enquiryType!);
  const subject = cleanText(values.subject!);
  const message = cleanText(values.message!);

  if (!isPublicEnquiryType(enquiryType)) {
    errors.enquiryType = "Select a valid enquiry category.";
  }
  if (!fullName || fullName.length > 120) {
    errors.fullName = "Enter your name (up to 120 characters).";
  }
  if (
    !email ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    errors.email = "Enter a valid email address.";
  }
  const phoneDigits = phone.replace(/\D/g, "");
  if (
    phone.length > 40 ||
    !/^[+()\d.\-\s]+$/.test(phone) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15
  ) {
    errors.phone = "Enter a valid phone number.";
  }
  if (!subject || subject.length > 180) {
    errors.subject = "Enter a subject (up to 180 characters).";
  }
  if (!message || message.length > 10000) {
    errors.message = "Enter a message (up to 10,000 characters).";
  }
  if (Object.keys(errors).length) return invalid(errors);

  const session = await getAuth().api.getSession({ headers: requestHeaders });
  const prisma = getPrisma();
  let customerId: string | null = null;
  if (session?.user.role === "customer") {
    const customer = await prisma.user.findFirst({
      where: {
        id: session.user.id,
        role: "customer",
        banned: false,
      },
      select: { id: true },
    });
    if (!customer) {
      return {
        success: false,
        message: "Your customer session is no longer active. Please sign in again.",
      };
    }
    customerId = customer.id;
  }

  const enquiry = await prisma.$transaction(async (transaction) => {
    const enquiryId = randomUUID();
    const enquiryNumber = `EN-${randomUUID()
      .replaceAll("-", "")
      .slice(0, 10)
      .toUpperCase()}`;
    const created = await transaction.enquiry.create({
      data: {
        id: enquiryId,
        enquiryNumber,
        customerId,
        customerName: fullName,
        customerEmail: email,
        customerPhone: phone,
        subject,
        enquiryType,
        description: message,
        source: "Website",
        priority: EnquiryPriority.MEDIUM,
        status: EnquiryStatus.NEW,
        createdById: customerId,
      },
      select: { enquiryNumber: true },
    });
    await transaction.enquiryStatusHistory.create({
      data: {
        id: randomUUID(),
        enquiryId,
        previousStatus: null,
        newStatus: EnquiryStatus.NEW,
        changedById: customerId,
      },
    });
    return created;
  });

  revalidatePath("/admin/enquiries");
  if (enquiryType === "CONTACT") revalidatePath("/admin/contact-us");
  revalidatePath("/customer/enquiries");
  return {
    success: true,
    enquiryNumber: enquiry.enquiryNumber,
    customerLinked: customerId !== null,
  };
}

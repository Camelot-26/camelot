"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { EnquiryPriority, EnquiryStatus } from "@/generated/prisma/client";
import { getAuth } from "@/lib/auth";
import {
  privateEventRequestKind,
  privateEventTypes,
  privateEventVenueOptions,
} from "@/lib/private-event-constants";
import { getPrivateEventBudgetOptions } from "@/lib/private-event-options";
import {
  formatCustomerEventRequest,
  serializeCustomerEventRequest,
  type CustomerEventRequestDetails,
} from "@/lib/customer-event-requests";
import { sendPrivateEventEmail } from "@/lib/private-event-notifications";
import { isPublicEnquiryRateLimited } from "@/lib/public-enquiry-protection";
import { getPrisma } from "@/lib/prisma";

type PrivateEventField =
  | "fullName"
  | "email"
  | "phone"
  | "eventType"
  | "preferredDate"
  | "alternativeDate"
  | "guestCount"
  | "eventName"
  | "requirements"
  | "preferredVenue"
  | "estimatedBudget"
  | "preferredContactMethod";
type PrivateEventErrors = Partial<Record<PrivateEventField, string>>;
type PrivateEventResult =
  | {
      success: true;
      enquiryNumber: string;
      customerLinked: boolean;
      confirmationEmailSent: boolean;
    }
  | { success: false; message: string; errors?: PrivateEventErrors };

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

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? date
    : null;
}

function invalid(errors: PrivateEventErrors): PrivateEventResult {
  return {
    success: false,
    message: "Please review the highlighted details and try again.",
    errors,
  };
}

export async function submitPrivateEventEnquiry(
  formData: FormData,
): Promise<PrivateEventResult> {
  if (readText(formData, "website")?.trim()) {
    return {
      success: false,
      message: "We could not verify this request. Please refresh and try again.",
    };
  }
  const requestHeaders = await headers();
  if (isPublicEnquiryRateLimited(requestHeaders)) {
    return {
      success: false,
      message: "Too many submissions. Please wait a while before trying again.",
    };
  }

  const values = {
    fullName: readText(formData, "fullName"),
    email: readText(formData, "email"),
    phone: readText(formData, "phone"),
    eventType: readText(formData, "eventType"),
    preferredDate: readText(formData, "preferredDate"),
    alternativeDate: readText(formData, "alternativeDate"),
    guestCount: readText(formData, "guestCount"),
    eventName: readText(formData, "eventName"),
    requirements: readText(formData, "requirements"),
    preferredVenue: readText(formData, "preferredVenue"),
    estimatedBudget: readText(formData, "estimatedBudget"),
    preferredContactMethod: readText(formData, "preferredContactMethod"),
  };
  const errors: PrivateEventErrors = {};
  for (const [field, value] of Object.entries(values) as [
    PrivateEventField,
    string | null,
  ][]) {
    if (
      value === null &&
      field !== "alternativeDate" &&
      field !== "eventName" &&
      field !== "requirements" &&
      field !== "preferredVenue" &&
      field !== "estimatedBudget" &&
      field !== "preferredContactMethod"
    ) {
      errors[field] = "This field is required.";
    }
  }
  if (Object.keys(errors).length) return invalid(errors);

  const fullName = cleanText(values.fullName!);
  const email = cleanText(values.email!).toLowerCase();
  const phone = cleanText(values.phone!);
  const eventTypeValue = cleanText(values.eventType!);
  const preferredDateValue = cleanText(values.preferredDate!);
  const alternativeDateValue = cleanText(values.alternativeDate ?? "");
  const guestCountValue = cleanText(values.guestCount!);
  const eventName = cleanText(values.eventName ?? "");
  const requirements = cleanText(values.requirements ?? "");
  const venueValue = cleanText(values.preferredVenue ?? "");
  const budgetValue = cleanText(values.estimatedBudget ?? "");
  const contactMethod = cleanText(values.preferredContactMethod ?? "");
  const eventType = privateEventTypes.find(
    (option) => option.value === eventTypeValue,
  );
  const preferredDate = validDate(preferredDateValue);
  const alternativeDate = alternativeDateValue
    ? validDate(alternativeDateValue)
    : null;
  const guestCount = Number(guestCountValue);
  const today = new Date().toISOString().slice(0, 10);
  const phoneDigits = phone.replace(/\D/g, "");
  const budgetOptions = getPrivateEventBudgetOptions();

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
  if (
    phone.length > 40 ||
    !/^[+()\d.\-\s]+$/.test(phone) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15
  ) {
    errors.phone = "Enter a valid phone number.";
  }
  if (!eventType) errors.eventType = "Select a valid event type.";
  if (!preferredDate || preferredDateValue < today) {
    errors.preferredDate = "Choose today or a future event date.";
  }
  if (
    alternativeDateValue &&
    (!alternativeDate ||
      alternativeDateValue < today ||
      alternativeDateValue === preferredDateValue)
  ) {
    errors.alternativeDate =
      "Choose a future alternative date different from your preferred date.";
  }
  if (
    !Number.isSafeInteger(guestCount) ||
    guestCount < 1 ||
    guestCount > 10000
  ) {
    errors.guestCount = "Enter an estimated guest count from 1 to 10,000.";
  }
  if (eventName.length > 180) {
    errors.eventName = "Event names must be 180 characters or fewer.";
  }
  if (requirements.length > 10000) {
    errors.requirements = "Requirements must be 10,000 characters or fewer.";
  }
  if (
    venueValue &&
    !privateEventVenueOptions.some((option) => option.value === venueValue)
  ) {
    errors.preferredVenue = "Select a valid venue preference.";
  }
  if (
    budgetValue &&
    budgetValue !== "DISCUSS" &&
    !budgetOptions.some((option) => option.value === budgetValue)
  ) {
    errors.estimatedBudget = "Select a configured budget option.";
  }
  if (!["", "EMAIL", "PHONE"].includes(contactMethod)) {
    errors.preferredContactMethod = "Select Email or Phone.";
  }
  if (Object.keys(errors).length) return invalid(errors);

  const customerSession = await getAuth().api.getSession({
    headers: requestHeaders,
  });
  let customerId: string | null = null;
  if (customerSession?.user.role === "customer") {
    const customer = await getPrisma().user.findFirst({
      where: {
        id: customerSession.user.id,
        role: "customer",
        banned: false,
      },
      select: { id: true },
    });
    if (!customer) {
      return {
        success: false,
        message:
          "Your customer session is no longer active. Please sign in again.",
      };
    }
    customerId = customer.id;
  }

  const prisma = getPrisma();
  const category = await prisma.eventCategory.findFirst({
    where: {
      name: { equals: eventType!.label, mode: "insensitive" },
      isActive: true,
    },
    select: { id: true },
  });
  const venueOption = privateEventVenueOptions.find(
    (option) => option.value === venueValue,
  );
  const budgetOption = budgetOptions.find(
    (option) => option.value === budgetValue,
  );
  const details: CustomerEventRequestDetails = {
    requestKind: privateEventRequestKind,
    eventName,
    categoryId: category?.id ?? "",
    categoryName: eventType!.label,
    eventDescription: "",
    preferredDate: preferredDateValue,
    preferredStartTime: "",
    preferredEndTime: "",
    companyName: "",
    expectedGuests: guestCount,
    adults: 0,
    children: 0,
    seatingArrangement: "",
    foodBeverageRequirements: "",
    decorationRequirements: "",
    entertainmentRequirements: "",
    specialRequirements: requirements,
    additionalNotes: "",
    alternativeDate: alternativeDateValue,
    preferredVenue: venueOption?.label ?? "",
    estimatedBudget:
      budgetOption?.label ??
      (budgetValue === "DISCUSS" ? "Prefer to discuss with the team" : ""),
    preferredContactMethod: contactMethod,
  };
  const enquiryNumber = `EVR-${randomUUID()
    .replaceAll("-", "")
    .slice(0, 10)
    .toUpperCase()}`;
  const subject = eventName || eventType!.label;
  const description = serializeCustomerEventRequest(details);
  if (description.length > 16000) {
    return {
      success: false,
      message: "Please shorten the additional requirements and try again.",
    };
  }

  await prisma.$transaction(async (transaction) => {
    const enquiryId = randomUUID();
    await transaction.enquiry.create({
      data: {
        id: enquiryId,
        enquiryNumber,
        customerId,
        customerName: fullName,
        customerEmail: email,
        customerPhone: phone,
        subject,
        enquiryType: eventType!.value,
        description,
        eventCategoryId: category?.id ?? null,
        preferredEventDate: preferredDate!,
        eventExpectedGuests: guestCount,
        source: "Website",
        priority: EnquiryPriority.MEDIUM,
        status: EnquiryStatus.NEW,
        createdById: customerId,
      },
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
  });

  revalidatePath("/admin/enquiries");
  revalidatePath("/admin/private-events");
  revalidatePath("/customer/events");
  revalidatePath("/customer/enquiries");

  const customerEmailText = [
    `Hello ${fullName},`,
    "",
    `We received private event enquiry ${enquiryNumber}.`,
    "Our team will review your requested date and requirements, then contact you to discuss availability, pricing, and arrangements.",
    "This enquiry is not a confirmed event or booking.",
    "",
    "Camelot Dining Entertainment",
  ].join("\n");
  const confirmationEmailSent = await sendPrivateEventEmail(
    email,
    "Camelot received your private event enquiry",
    customerEmailText,
  );
  try {
    const admins = await prisma.user.findMany({
      where: { role: "admin", banned: false },
      select: { email: true },
    });
    const adminEmails = [...new Set(admins.map((admin) => admin.email.trim()).filter(Boolean))];
    if (adminEmails.length) {
      const adminText = [
        `Private event enquiry ${enquiryNumber}`,
        "",
        `Type: ${eventType!.label}`,
        `Preferred date: ${preferredDateValue}`,
        `Alternative date: ${alternativeDateValue || "Not provided"}`,
        `Estimated guests: ${guestCount}`,
        `Name: ${fullName}`,
        `Email: ${email}`,
        `Phone: ${phone}`,
        "",
        formatCustomerEventRequest(details),
        "",
        "Review and respond in Admin → Operations → Enquiry.",
      ].join("\n");
      await sendPrivateEventEmail(
        adminEmails,
        `New private event enquiry ${enquiryNumber}`,
        adminText,
      );
    }
  } catch (error) {
    console.error("Could not notify admins about a private event enquiry.", error);
  }

  return {
    success: true,
    enquiryNumber,
    customerLinked: customerId !== null,
    confirmationEmailSent,
  };
}

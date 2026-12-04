import {
  privateEventTypes,
  privateEventTypeLabel,
} from "@/lib/private-event-constants";

export const enquiryStatuses = [
  "NEW",
  "OPEN",
  "IN_PROGRESS",
  "WAITING_FOR_CUSTOMER",
  "FOLLOW_UP_REQUIRED",
  "CONVERTED",
  "CLOSED",
  "LOST",
] as const;

export const agentEnquiryStatuses = [
  "NEW",
  "OPEN",
  "IN_PROGRESS",
  "WAITING_FOR_CUSTOMER",
  "FOLLOW_UP_REQUIRED",
  "CLOSED",
  "LOST",
] as const;

export const enquiryPriorities = ["LOW", "MEDIUM", "HIGH"] as const;

export const generalEnquiryTypes = [
  { label: "Dining & Restaurant", value: "GENERAL_DINING_RESTAURANT" },
  { label: "Food & Drinks", value: "GENERAL_FOOD_DRINKS" },
  {
    label: "Entertainment & Performances",
    value: "GENERAL_ENTERTAINMENT_PERFORMANCES",
  },
  { label: "Venue & Facilities", value: "GENERAL_VENUE_FACILITIES" },
  { label: "Group Dining", value: "GENERAL_GROUP_DINING" },
  { label: "General Questions", value: "GENERAL_QUESTIONS" },
  { label: "Other", value: "GENERAL_OTHER" },
] as const;

export const enquiryTypes = [
  "CONTACT",
  ...generalEnquiryTypes.map((type) => type.value),
  ...privateEventTypes.map((type) => type.value),
  "Dining",
  "General dining",
  "Group dining",
  "Birthday celebration",
  "Private event",
  "Corporate event",
  "Venue information",
  "Menu and pricing",
  "Other",
] as const;

export const enquirySources = [
  "Website",
  "Customer Portal",
  "Phone",
  "Email",
  "Walk-in",
  "Social media",
  "Other",
] as const;

export const customerEnquiryTypes = [
  { label: "General Inquiry", value: "General dining" },
  { label: "Dining", value: "Dining" },
  { label: "Group Dining", value: "Group dining" },
  { label: "Birthday", value: "Birthday celebration" },
  { label: "Private Event", value: "Private event" },
  { label: "Corporate Event", value: "Corporate event" },
  { label: "Menu and Pricing", value: "Menu and pricing" },
  { label: "Venue Information", value: "Venue information" },
  { label: "Other", value: "Other" },
] as const;

export const customerEnquiryFilterTypes = [
  { label: "Contact", value: "CONTACT" },
  ...generalEnquiryTypes,
  ...privateEventTypes,
  ...customerEnquiryTypes,
] as const;

export function enquiryTypeLabel(value: string) {
  if (value === "CONTACT") return "Contact";
  return (
    generalEnquiryTypes.find((type) => type.value === value)?.label ??
    privateEventTypeLabel(value)
  );
}

export function isPublicEnquiryType(value: string) {
  return value === "CONTACT" || generalEnquiryTypes.some((type) => type.value === value);
}

export type EnquiryStatusValue = (typeof enquiryStatuses)[number];
export type EnquiryPriorityValue = (typeof enquiryPriorities)[number];
export type EnquiryTypeValue = (typeof enquiryTypes)[number];
export type EnquirySourceValue = (typeof enquirySources)[number];

export type EnquiryInput = {
  id?: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  subject: string;
  enquiryType: string;
  description: string;
  source: string;
  priority: string;
  status: string;
  assignedAgentId: string;
  internalNotes: string;
  statusRemarks: string;
};

export type EnquiryActionResult =
  | {
      success: true;
      enquiryNumber?: string;
      bookingNumber?: string;
      customerEmailSent?: boolean;
      agentEmailSent?: boolean;
    }
  | { success: false; message: string };

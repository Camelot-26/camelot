import { privateEventRequestKind } from "@/lib/private-event-constants";

export type CustomerEventRequestDetails = {
  eventName: string;
  categoryId: string;
  categoryName: string;
  eventDescription: string;
  preferredDate: string;
  preferredStartTime: string;
  preferredEndTime: string;
  companyName: string;
  expectedGuests: number;
  adults: number;
  children: number;
  seatingArrangement: string;
  foodBeverageRequirements: string;
  decorationRequirements: string;
  entertainmentRequirements: string;
  specialRequirements: string;
  additionalNotes: string;
  requestKind?: typeof privateEventRequestKind;
  alternativeDate?: string;
  preferredVenue?: string;
  estimatedBudget?: string;
  preferredContactMethod?: string;
};

const requestPrefix = "CAMELOT_CUSTOMER_EVENT_REQUEST_V1\n";

export function serializeCustomerEventRequest(
  details: CustomerEventRequestDetails,
) {
  return `${requestPrefix}${JSON.stringify(details)}`;
}

export function parseCustomerEventRequest(
  description: string,
): CustomerEventRequestDetails | null {
  if (!description.startsWith(requestPrefix)) return null;
  let value: unknown;
  try {
    value = JSON.parse(description.slice(requestPrefix.length));
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;

  const record = value as Record<string, unknown>;
  const isPrivateEventRequest = record.requestKind === privateEventRequestKind;
  if (record.requestKind !== undefined && !isPrivateEventRequest) return null;
  const stringKeys = [
    "eventName",
    "categoryId",
    "categoryName",
    "eventDescription",
    "preferredDate",
    "preferredStartTime",
    "preferredEndTime",
    "companyName",
    "seatingArrangement",
    "foodBeverageRequirements",
    "decorationRequirements",
    "entertainmentRequirements",
    "specialRequirements",
    "additionalNotes",
  ] as const;
  if (
    stringKeys.some((key) => typeof record[key] !== "string") ||
    !Number.isSafeInteger(record.expectedGuests) ||
    !Number.isSafeInteger(record.adults) ||
    !Number.isSafeInteger(record.children)
  ) {
    return null;
  }
  if (
    isPrivateEventRequest &&
    (typeof record.alternativeDate !== "string" ||
      typeof record.preferredVenue !== "string" ||
      typeof record.estimatedBudget !== "string" ||
      (record.preferredContactMethod !== "" &&
        record.preferredContactMethod !== "EMAIL" &&
        record.preferredContactMethod !== "PHONE"))
  ) {
    return null;
  }

  return record as CustomerEventRequestDetails;
}

export function formatCustomerEventRequest(
  details: CustomerEventRequestDetails,
) {
  const lines = [
    `Event name: ${details.eventName || "Not provided"}`,
    `Event category: ${details.categoryName}`,
    `Preferred date: ${details.preferredDate}`,
  ];
  if (details.requestKind === privateEventRequestKind) {
    lines.push(
      `Alternative date: ${details.alternativeDate || "Not provided"}`,
      `Expected guests: ${details.expectedGuests}`,
      `Preferred venue/space: ${details.preferredVenue || "No preference"}`,
      `Estimated budget: ${details.estimatedBudget || "Not provided"}`,
      `Preferred contact method: ${
        details.preferredContactMethod === "EMAIL"
          ? "Email"
          : details.preferredContactMethod === "PHONE"
            ? "Phone"
            : "No preference"
      }`,
      `Additional requirements: ${details.specialRequirements || "Not provided"}`,
    );
  } else {
    lines.push(
      `Event description: ${details.eventDescription || "Not provided"}`,
      `Preferred time: ${details.preferredStartTime}–${details.preferredEndTime}`,
      `Company: ${details.companyName || "Not provided"}`,
      `Expected guests: ${details.expectedGuests} (${details.adults} adults, ${details.children} children)`,
      `Preferred seating: ${details.seatingArrangement || "Not provided"}`,
      `Food and beverage: ${details.foodBeverageRequirements || "Not provided"}`,
      `Decorations: ${details.decorationRequirements || "Not provided"}`,
      `Entertainment: ${details.entertainmentRequirements || "Not provided"}`,
      `Special requirements: ${details.specialRequirements || "Not provided"}`,
      `Additional notes: ${details.additionalNotes || "Not provided"}`,
    );
  }
  return lines.join("\n");
}

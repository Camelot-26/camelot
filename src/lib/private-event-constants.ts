export const privateEventRequestKind = "PRIVATE_EVENT_ENQUIRY";

export const privateEventTypes = [
  { label: "Birthday Celebration", value: "PRIVATE_EVENT_BIRTHDAY_CELEBRATION" },
  { label: "Corporate Event", value: "PRIVATE_EVENT_CORPORATE_EVENT" },
  { label: "Anniversary", value: "PRIVATE_EVENT_ANNIVERSARY" },
  { label: "Private Dining", value: "PRIVATE_EVENT_PRIVATE_DINING" },
  { label: "Group Celebration", value: "PRIVATE_EVENT_GROUP_CELEBRATION" },
  {
    label: "Wedding / Engagement",
    value: "PRIVATE_EVENT_WEDDING_ENGAGEMENT",
  },
  { label: "Other", value: "PRIVATE_EVENT_OTHER" },
] as const;

export const privateEventEnquiryTypes = privateEventTypes.map(
  (eventType) => eventType.value,
);

export function isPrivateEventEnquiryType(value: string) {
  return privateEventEnquiryTypes.some((type) => type === value);
}

export function privateEventTypeLabel(value: string) {
  return privateEventTypes.find((type) => type.value === value)?.label ?? value;
}

export const privateEventVenueOptions = [
  { label: "No preference", value: "" },
  { label: "Please suggest a suitable space", value: "DISCUSS" },
] as const;

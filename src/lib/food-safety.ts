// Shared food-safety rules (safe for browser and server).

export const TEMP_LIMITS = {
  cold: { max: 41, label: "41°F or below" },
  frozen: { max: 0, label: "0°F or below" },
  hot: { min: 135, label: "135°F or above" },
} as const;
export type TempKind = keyof typeof TEMP_LIMITS;

export function isTempInRange(kind: TempKind, tempF: number) {
  if (kind === "hot") return tempF >= TEMP_LIMITS.hot.min;
  return tempF <= TEMP_LIMITS[kind].max;
}

export const TEMP_UNITS = [
  { unit: "Walk-in cooler", kind: "cold" },
  { unit: "Walk-in freezer", kind: "frozen" },
  { unit: "Line reach-in", kind: "cold" },
  { unit: "Bar cooler", kind: "cold" },
  { unit: "Dessert reach-in", kind: "cold" },
  { unit: "Hot well", kind: "hot" },
] as const;

export const COMP_REASONS = [
  "Guest recovery",
  "Expired gift honored",
  "Regular or VIP",
  "Staff or kitchen error",
  "Event or marketing",
] as const;

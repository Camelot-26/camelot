export const INVENTORY_CATEGORIES = ["Food", "Liquor", "Beer", "Wine", "Non-alcoholic", "Supplies"] as const;
export const INVENTORY_UNITS = ["each", "lb", "oz", "kg", "case", "bottle", "gallon", "L"] as const;
export const INVENTORY_STORAGE = ["Walk-in", "Freezer", "Dry storage", "Bar"] as const;

/** Barcodes as scanners send them: digits and letters only, up to 64 characters. */
export function normalizeBarcode(value: unknown) {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[^0-9A-Za-z\-]/g, "").slice(0, 64);
  return cleaned.length >= 4 ? cleaned : null;
}

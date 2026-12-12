// Shared rules for shows (safe for browser and server).
export const SHOW_CATEGORIES = ["Live music", "Featured performance", "Comedy", "Immersive night", "Brunch show", "Special night"] as const;
export const SHOW_IMAGES = [
  { path: "/assets/tour-main-hall.png", label: "Main hall" },
  { path: "/assets/booth-couch.webp", label: "Royal booths" },
  { path: "/assets/cocktail-glassware.webp", label: "Cocktails" },
  { path: "/assets/welcome-drinks.webp", label: "Welcome drinks" },
  { path: "/assets/centerpieces-wide.webp", label: "Table" },
  { path: "/assets/tour-party-room.png", label: "Private lounge" },
] as const;

export type SaleState = "not-yet" | "members" | "open" | "full" | "past";

/** Who can request seats right now. */
export function saleState(show: { startsAt: Date; presaleAt: Date | null; onSaleAt: Date | null; capacity: number | null }, seatsTaken: number, now = new Date()): SaleState {
  if (show.startsAt <= now) return "past";
  if (show.capacity !== null && seatsTaken >= show.capacity) return "full";
  const onSale = show.onSaleAt ?? show.presaleAt;
  if (onSale && onSale <= now) return "open";
  if (show.presaleAt && show.presaleAt <= now) return "members";
  if (!show.presaleAt && !show.onSaleAt) return "open";
  return "not-yet";
}

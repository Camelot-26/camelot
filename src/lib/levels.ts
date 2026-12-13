/** Camelot Rewards levels. Kept free of other imports so any screen can use it. */
export const LEVELS = {
  KNIGHT: { name: "Knight", rate: 1, rank: 0, card: "knight" },
  CHAMPION: { name: "Champion", rate: 2, rank: 1, card: "champion" },
  PENDRAGON: { name: "Pendragon", rate: 5, rank: 2, card: "pendragon" },
} as const;
export type Level = keyof typeof LEVELS;

export function asLevel(value: string | null | undefined): Level {
  return value === "PENDRAGON" || value === "CHAMPION" ? value : "KNIGHT";
}

export function levelName(value: string | null | undefined) {
  return LEVELS[asLevel(value)].name;
}

function venueIsoToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** The guest's level today: a level whose year ran out drops back to Knight. */
export function currentLevel(guest: { level: string; levelUntil: Date | null; pendragonInvite?: boolean }): Level {
  if (guest.pendragonInvite) return "PENDRAGON";
  const level = asLevel(guest.level);
  if (level === "KNIGHT" || !guest.levelUntil) return level;
  return guest.levelUntil.toISOString().slice(0, 10) >= venueIsoToday() ? level : "KNIGHT";
}

// Three Gates rewards: shared rules (no server-only imports, safe for client too).

/** Letters/digits that are hard to confuse when hand-written or read aloud. */
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const REWARD_CODE_PATTERN = /^CM-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

export function generateRewardCode(randomBytes: (size: number) => Uint8Array) {
  const bytes = randomBytes(6);
  let body = "";
  for (const byte of bytes) body += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return `CM-${body}`;
}

/** Accepts "cm4k7p9x", "CM-4K7P9X", " cm 4k7p 9x " and returns "CM-4K7P9X" (or null). */
export function normalizeRewardCode(input: unknown) {
  if (typeof input !== "string") return null;
  let value = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (value.startsWith("CM")) value = value.slice(2);
  const code = `CM-${value}`;
  return REWARD_CODE_PATTERN.test(code) ? code : null;
}

/** US-first phone normalization: returns digits with country code, e.g. "19515551234". */
export function normalizePhone(input: unknown) {
  if (typeof input !== "string") return null;
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10) return `1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return digits;
  if (digits.length >= 8 && digits.length <= 15 && input.trim().startsWith("+")) return digits;
  return null;
}

const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** Month and day from form fields. Both blank → null; one blank or impossible date → "invalid". */
export function parseMonthDay(monthInput: unknown, dayInput: unknown) {
  const monthText = typeof monthInput === "string" ? monthInput.trim() : "";
  const dayText = typeof dayInput === "string" ? dayInput.trim() : "";
  if (!monthText && !dayText) return null;
  const month = Number(monthText);
  const day = Number(dayText);
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12) return "invalid";
  if (day < 1 || day > (DAYS_IN_MONTH.at(month - 1) ?? 0)) return "invalid";
  return { month, day };
}

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export function formatPhone(phone: string) {
  if (phone.length === 11 && phone.startsWith("1")) {
    return `(${phone.slice(1, 4)}) ${phone.slice(4, 7)}-${phone.slice(7)}`;
  }
  return `+${phone}`;
}

export const REWARD_GATES = [
  {
    gate: 1,
    label: "Gate 1 · First visit",
    hint: "Given at the end of a first visit. Brings the guest back for visit 2.",
    defaultOffer: "Complimentary signature entrée on your next visit",
    defaultCost: 7,
  },
  {
    gate: 2,
    label: "Gate 2 · Second visit",
    hint: "Hand-written by the manager on visit 2. Brings the guest back for visit 3.",
    defaultOffer: "$10 off a cocktail flight on your next visit",
    defaultCost: 0,
  },
  {
    gate: 3,
    label: "Gate 3 · Third visit",
    hint: "Given on visit 3. After this the guest joins the Round Table membership.",
    defaultOffer: "Complimentary signature dessert",
    defaultCost: 4,
  },
] as const;

export const DEFAULT_REWARD_VALID_DAYS = 14;

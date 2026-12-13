import "server-only";
import { currentLevel } from "@/lib/levels";
import { getPrisma } from "@/lib/prisma";
import { formatPhone, normalizePhone } from "@/lib/rewards";

export const GUEST_FILTERS = [
  { key: "all", label: "All guests" },
  { key: "opening", label: "Opening List" },
  { key: "email", label: "Email opt-in" },
  { key: "sms", label: "Text opt-in" },
  { key: "regulars", label: "Regulars (3+ visits)" },
  { key: "champion", label: "Champions" },
  { key: "pendragon", label: "Pendragons" },
  { key: "birthday", label: "Birthday or anniversary this month" },
  { key: "account", label: "Has an account" },
] as const;
export type GuestFilter = (typeof GUEST_FILTERS)[number]["key"];

export type DirectoryGuest = {
  key: string;
  name: string;
  email: string | null;
  phone: string | null;
  visits: number;
  specialDay: string | null;
  onOpeningList: boolean;
  emailOptIn: boolean;
  smsOptIn: boolean;
  hasAccount: boolean;
  sources: string[];
  addedAt: Date;
  cardCode: string | null;
  level: string;
  specialMonth: number[];
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * One list of everyone the venue knows, built from the guest records, the existing
 * Opening List, the existing Subscribers and guest accounts. People are matched by
 * mobile number first, then by email, so nobody shows twice.
 */
export async function getGuestDirectory(): Promise<DirectoryGuest[]> {
  const prisma = getPrisma();
  const [guests, opening, subscribers, accounts] = await Promise.all([
    prisma.guest.findMany(),
    prisma.openingListEntry.findMany({ select: { name: true, email: true, phone: true, createdAt: true } }),
    prisma.marketingSubscriber.findMany({ select: { name: true, email: true, phone: true, isSubscribed: true, createdAt: true } }),
    prisma.user.findMany({ where: { role: "customer" }, select: { name: true, email: true, phone: true, createdAt: true } }),
  ]);

  const byPhone = new Map<string, DirectoryGuest>();
  const byEmail = new Map<string, DirectoryGuest>();
  const list: DirectoryGuest[] = [];

  function find(phone: string | null, email: string | null) {
    return (phone && byPhone.get(phone)) || (email && byEmail.get(email)) || null;
  }
  function index(entry: DirectoryGuest) {
    if (entry.phone) byPhone.set(entry.phone, entry);
    if (entry.email) byEmail.set(entry.email, entry);
  }
  function upsert(raw: { name: string | null; email: string | null; phone: string | null; at: Date }, source: string) {
    const phone = raw.phone ? normalizePhone(raw.phone) : null;
    const email = raw.email ? raw.email.trim().toLowerCase() : null;
    let entry = find(phone, email);
    if (!entry) {
      entry = {
        key: phone ?? email ?? `${source}-${list.length}`,
        name: raw.name?.trim() || "Guest",
        email, phone, visits: 0, specialDay: null,
        onOpeningList: false, emailOptIn: false, smsOptIn: false, hasAccount: false,
        sources: [], addedAt: raw.at, specialMonth: [], cardCode: null, level: "KNIGHT",
      };
      list.push(entry);
    }
    entry.phone ??= phone;
    entry.email ??= email;
    if (entry.name === "Guest" && raw.name) entry.name = raw.name;
    if (raw.at < entry.addedAt) entry.addedAt = raw.at;
    if (!entry.sources.includes(source)) entry.sources.push(source);
    index(entry);
    return entry;
  }

  for (const guest of guests) {
    const entry = upsert({ name: guest.name, email: guest.email, phone: guest.phone, at: guest.createdAt }, guest.source === "opening-list" || guest.source === "founding-list" ? "Opening List" : guest.source === "rewards" ? "Gift card" : guest.source);
    entry.visits = guest.visitCount;
    entry.cardCode = guest.cardCode;
    entry.level = currentLevel(guest);
    entry.emailOptIn ||= guest.emailConsent;
    entry.smsOptIn ||= guest.smsConsent;
    const days = [
      guest.birthMonth && guest.birthDay ? `${MONTHS[guest.birthMonth - 1]} ${guest.birthDay} birthday` : null,
      guest.anniversaryMonth && guest.anniversaryDay ? `${MONTHS[guest.anniversaryMonth - 1]} ${guest.anniversaryDay} anniversary` : null,
    ].filter(Boolean);
    entry.specialDay = days.length ? days.join(" · ") : null;
    entry.specialMonth = [guest.birthMonth, guest.anniversaryMonth].filter((value): value is number => Boolean(value));
  }
  for (const row of opening) upsert({ ...row, at: row.createdAt }, "Opening List").onOpeningList = true;
  for (const row of subscribers) {
    const entry = upsert({ ...row, at: row.createdAt }, "Subscriber");
    entry.emailOptIn ||= row.isSubscribed;
  }
  for (const row of accounts) upsert({ ...row, at: row.createdAt }, "Account").hasAccount = true;
  for (const entry of list) if (entry.sources.includes("Opening List")) entry.onOpeningList = true;

  return list.sort((a, b) => b.addedAt.getTime() - a.addedAt.getTime());
}

export function filterGuests(list: DirectoryGuest[], filter: GuestFilter, query: string, month: number) {
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  return list.filter((guest) => {
    if (filter === "opening" && !guest.onOpeningList) return false;
    if (filter === "email" && !guest.emailOptIn) return false;
    if (filter === "sms" && !guest.smsOptIn) return false;
    if (filter === "regulars" && guest.visits < 3) return false;
    if (filter === "champion" && guest.level !== "CHAMPION") return false;
    if (filter === "pendragon" && guest.level !== "PENDRAGON") return false;
    if (filter === "birthday" && !guest.specialMonth.includes(month)) return false;
    if (filter === "account" && !guest.hasAccount) return false;
    if (!q) return true;
    const card = (guest.cardCode ?? "").toLowerCase();
    return card.includes(q.replace(/\s/g, "")) || guest.name.toLowerCase().includes(q) || (guest.email ?? "").includes(q) || (digits.length >= 3 && (guest.phone ?? "").endsWith(digits));
  });
}

/** Full number for roles allowed to see it, otherwise only the last 4 digits. */
export function showPhone(phone: string | null, full: boolean) {
  if (!phone) return "—";
  return full ? formatPhone(phone) : `••• •••-${phone.slice(-4)}`;
}

"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { CHAMPION_VISITS, formatCardCode, normalizeCardCode, parseBillTotal, recordVisit } from "@/lib/visits";
import { currentLevel, evaluateLevel, guestDateOffers, issueOffer, levelName, newOutbox, postBill, REWARD_POINTS, sendOfferEmails, yearProgress } from "@/lib/loyalty";
import { getPrisma } from "@/lib/prisma";
import {
  DEFAULT_REWARD_VALID_DAYS,
  generateRewardCode,
  normalizePhone,
  formatPhone,
  normalizeRewardCode,
} from "@/lib/rewards";

export type RewardActionResult =
  | { success: true; message: string; code?: string }
  | { success: false; message: string };

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function cleanText(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max);
}

async function currentStaff() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return { id: session?.user.id ?? null, name: session?.user.name ?? null };
}

/**
 * Manager gives a one-off offer to a guest (a comp, an apology, a thank-you).
 * Automatic offers (points rewards, birthdays and so on) are given by the system.
 * Physical card: type the pre-printed code. Digital: leave code blank to generate one.
 */
export async function issueRewardCard(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("rewards.manage");
  if (!record(value)) return { success: false, message: "Enter the offer details." };

  const offer = cleanText(value.offer, 160);
  if (!offer) return { success: false, message: "Write the offer, e.g. Dessert on us." };

  const costInput = cleanText(value.offerCost, 12);
  const offerCost = costInput === "" ? null : Number(costInput);
  if (offerCost !== null && (!Number.isFinite(offerCost) || offerCost < 0 || offerCost > 1000)) {
    return { success: false, message: "Enter the cost to Camelot in dollars, e.g. 7." };
  }

  const validDays = cleanText(value.validDays, 4) === "" ? DEFAULT_REWARD_VALID_DAYS : Number(value.validDays);
  if (!Number.isInteger(validDays) || validDays < 1 || validDays > 365) {
    return { success: false, message: "Valid days must be between 1 and 365." };
  }

  const rawCode = cleanText(value.code, 20);
  const channel = rawCode ? "physical" : "digital";
  const code = rawCode ? normalizeRewardCode(rawCode) : generateRewardCode(randomBytes);
  if (!code) return { success: false, message: "That card code is not valid. It looks like CM-4K7P9X." };

  const query = cleanText(value.phone, 40);
  const card = normalizeCardCode(query);
  const phone = card ? null : query ? normalizePhone(query) : null;
  if (query && !card && !phone) return { success: false, message: "Enter the guest's card number or mobile." };
  const guestName = cleanText(value.guestName, 120) || null;
  const notes = cleanText(value.notes, 500) || null;

  const prisma = getPrisma();
  const staff = await currentStaff();
  const now = new Date();
  const outbox = newOutbox();

  try {
    await prisma.$transaction(async (tx) => {
      if (await tx.rewardCard.findUnique({ where: { code } })) throw new Error("DUPLICATE_CODE");
      let guestId: string | null = null;
      if (card) {
        guestId = (await tx.guest.findUnique({ where: { cardCode: card }, select: { id: true } }))?.id ?? null;
        if (!guestId) throw new Error("NO_GUEST");
      } else if (phone) {
        guestId = (await tx.guest.upsert({
          where: { phone },
          create: { id: randomUUID(), phone, name: guestName, source: "staff-offer" },
          update: guestName ? { name: guestName } : {},
        })).id;
      }
      const id = randomUUID();
      await tx.rewardCard.create({
        data: { id, code, kind: "staff", offer, offerCost, channel, guestId, issuedById: staff.id, issuedByName: staff.name, expiresAt: new Date(now.getTime() + validDays * 86_400_000), notes },
      });
      if (guestId) outbox.cardIds.push(id);
    });
  } catch (error) {
    if (error instanceof Error && error.message === "DUPLICATE_CODE") return { success: false, message: `Card ${code} was already used. Use a new card.` };
    if (error instanceof Error && error.message === "NO_GUEST") return { success: false, message: `No guest with card ${formatCardCode(card)}.` };
    console.error("Could not give the offer.", error);
    return { success: false, message: "Could not save the offer. Please try again." };
  }

  await sendOfferEmails(outbox);
  revalidatePath("/admin/rewards");
  return {
    success: true,
    code,
    message: outbox.cardIds.length
      ? `Offer ${code} added to the guest's account and emailed to them.`
      : channel === "digital"
        ? `Offer ${code} created. Share the link /reward/${code} with the guest.`
        : `Card ${code} logged.`,
  };
}

/** Staff applies an offer when the guest pays. */
export async function redeemRewardCard(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("rewards.view");
  if (!record(value)) return { success: false, message: "Enter the offer code." };
  const code = normalizeRewardCode(value.code);
  if (!code) return { success: false, message: "That code is not valid. It looks like CM-4K7P9X." };

  const phoneInput = cleanText(value.phone, 40);
  const phone = phoneInput ? normalizePhone(phoneInput) : null;
  if (phoneInput && !phone) return { success: false, message: "Enter a valid phone number." };

  const prisma = getPrisma();
  const staff = await currentStaff();
  const now = new Date();

  const card = await prisma.rewardCard.findUnique({ where: { code } });
  if (!card) return { success: false, message: `No offer ${code} found. Check the code.` };
  if (card.status === "REDEEMED") {
    return { success: false, message: `Already used on ${card.redeemedAt?.toLocaleDateString("en-US") ?? "an earlier visit"}.` };
  }
  if (card.status === "VOID") return { success: false, message: "This offer was cancelled." };
  if (card.expiresAt < now) {
    return { success: false, message: `Expired on ${card.expiresAt.toLocaleDateString("en-US")}. A manager may honor it as a courtesy.` };
  }

  await prisma.$transaction(async (tx) => {
    let guestId = card.guestId;
    if (!guestId && phone) {
      guestId = (await tx.guest.upsert({ where: { phone }, create: { id: randomUUID(), phone }, update: {} })).id;
    }
    if (guestId) await recordVisit(tx, guestId, staff.name, "offer-used");
    // Conditional update protects against two staff using the same offer at once.
    const updated = await tx.rewardCard.updateMany({
      where: { id: card.id, status: "ISSUED" },
      data: { status: "REDEEMED", redeemedAt: now, redeemedByName: staff.name, guestId },
    });
    if (updated.count !== 1) throw new Error("ALREADY_REDEEMED");
  });

  revalidatePath("/admin/rewards");
  return {
    success: true,
    message: `Used: ${card.offer}.${card.minSpend ? ` Only on a bill of $${Number(card.minSpend).toFixed(0)} or more.` : ""}`,
  };
}

export async function voidRewardCard(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("rewards.manage");
  if (!record(value) || typeof value.id !== "string") return { success: false, message: "Select a card." };
  const updated = await getPrisma().rewardCard.updateMany({
    where: { id: value.id, status: "ISSUED" },
    data: { status: "VOID" },
  });
  revalidatePath("/admin/rewards");
  return updated.count === 1
    ? { success: true, message: "Card cancelled." }
    : { success: false, message: "Only unused cards can be cancelled." };
}

export type CheckInOffer = { code: string; offer: string; expires: string; minSpend: number | null };
export type CheckInGuest = {
  id: string;
  name: string;
  phone: string;
  cardCode: string;
  level: string;
  levelName: string;
  visitCount: number;
  visitsThisYear: number;
  points: number;
  toNextReward: number;
  birthdayThisMonth: boolean;
  anniversaryThisMonth: boolean;
  offers: CheckInOffer[];
  notes: string | null;
};

export type CheckInResult =
  | { success: true; message: string; guest: CheckInGuest; counted: boolean; upgradedTo: string | null; pointsEarned: number }
  | { success: false; message: string; matches?: { id: string; name: string; phoneEnd: string; cardCode: string }[]; canAdd?: boolean };

/**
 * Host checks a guest in when the bill is paid: by card number, full mobile, or the last 4 digits.
 * Counts the visit once per day, adds the points, gives any offer the guest now qualifies for,
 * and tells the host what to do next.
 */
export async function checkInGuest(value: unknown): Promise<CheckInResult> {
  const actor = await requireAdminPermission("rewards.view");
  if (!record(value)) return { success: false, message: "Enter a card number or mobile." };
  const query = cleanText(value.query, 40);
  const guestIdInput = typeof value.guestId === "string" ? value.guestId : null;
  const addName = cleanText(value.name, 120) || null;
  // Look up only: show the guest's card, points and offers without counting a visit.
  const lookup = value.lookup === true;
  const total = lookup ? 0 : parseBillTotal(value.total);
  if (total === null) return { success: false, message: "Enter the bill total. A visit counts once the guest has paid. To only see their points, press Look up." };
  const prisma = getPrisma();
  const staff = await currentStaff();
  const outbox = newOutbox();

  let guestId = guestIdInput;
  let added = false;
  if (!guestId) {
    const card = normalizeCardCode(query);
    const phone = normalizePhone(query);
    const digits = query.replace(/\D/g, "");
    if (card) {
      guestId = (await prisma.guest.findUnique({ where: { cardCode: card }, select: { id: true } }))?.id ?? null;
      if (!guestId) return { success: false, message: `No guest with card ${formatCardCode(card)}.` };
    } else if (phone) {
      guestId = (await prisma.guest.findUnique({ where: { phone }, select: { id: true } }))?.id ?? null;
      if (!guestId && value.add === true && !lookup) {
        guestId = (await prisma.guest.create({ data: { id: randomUUID(), phone, name: addName, source: "check-in" }, select: { id: true } })).id;
        added = true;
      }
      if (!guestId) return { success: false, message: "Not a member yet. Add them now: it’s free and they earn points on tonight’s bill.", canAdd: true };
    } else if (digits.length === 4) {
      const matches = await prisma.guest.findMany({ where: { phone: { endsWith: digits } }, take: 6, select: { id: true, name: true, phone: true, cardCode: true } });
      if (!matches.length) return { success: false, message: `No guest with a mobile ending in ${digits}.` };
      if (matches.length > 1) {
        return { success: false, message: "More than one guest matches. Pick the right one.", matches: matches.map((m) => ({ id: m.id, name: m.name ?? "Guest", phoneEnd: m.phone.slice(-4), cardCode: formatCardCode(m.cardCode) })) };
      }
      guestId = matches[0].id;
    } else {
      return { success: false, message: "Enter a card number (CM 4471 2208), a mobile, or the last 4 digits." };
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    if (added) await issueOffer(tx, guestId, "first_visit", `first_visit:${guestId}`, outbox);
    const visit = lookup ? { counted: false, visitCount: 0, tonightSpend: null } : await recordVisit(tx, guestId, staff.name, "check-in", total);
    const bill = lookup
      ? { points: 0, double: false, rate: 0, rewardsEarned: 0, referrerCredited: false, upgradedTo: null, level: "KNIGHT" as const, year: { visits: 0, points: 0, spend: 0 } }
      : await postBill(tx, guestId, total, outbox);
    if (!lookup) await guestDateOffers(tx, guestId, outbox);
    const guest = await tx.guest.findUniqueOrThrow({
      where: { id: guestId },
      include: { cards: { where: { status: "ISSUED", expiresAt: { gt: new Date() } }, orderBy: { expiresAt: "asc" } } },
    });
    return { visit, bill, guest, year: await yearProgress(tx, guestId) };
  }, { timeout: 20_000 });
  await sendOfferEmails(outbox);

  const month = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", month: "numeric" }).format(new Date()));
  const g = result.guest;
  const level = currentLevel(g);
  const full = actor.isSuperAdmin || actor.adminPermissions.includes("guests.manage");
  const guest: CheckInGuest = {
    id: g.id,
    name: g.name ?? "Guest",
    phone: full ? formatPhone(g.phone) : `••• •••-${g.phone.slice(-4)}`,
    cardCode: formatCardCode(g.cardCode),
    level,
    levelName: levelName(level),
    visitCount: g.visitCount,
    visitsThisYear: result.year.visits,
    points: g.pointsBalance,
    toNextReward: REWARD_POINTS - (g.pointsBalance % REWARD_POINTS),
    birthdayThisMonth: g.birthMonth === month,
    anniversaryThisMonth: g.anniversaryMonth === month,
    offers: g.cards.map((c) => ({
      code: c.code,
      offer: c.offer,
      expires: c.expiresAt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      minSpend: c.minSpend ? Number(c.minSpend) : null,
    })),
    notes: g.notes,
  };

  const b = result.bill;
  const steps: string[] = [];
  if (b.upgradedTo === "PENDRAGON") steps.push(`${guest.name} just became a Pendragon. The GM was asked to call them within 2 days.`);
  else if (b.upgradedTo === "CHAMPION") steps.push(`${guest.name} just became a Champion. A manager task was created to hand over the silver card.`);
  else if (level === "PENDRAGON") steps.push("Pendragon: welcome drink on the house, and let the manager know they are here.");
  else if (level === "CHAMPION") steps.push("Champion: welcome drink on the house.");
  if (b.rewardsEarned) steps.push(`Passed ${REWARD_POINTS} points: ${b.rewardsEarned === 1 ? "a $20 reward was" : `${b.rewardsEarned} $20 rewards were`} added to their account and emailed.`);
  if (b.referrerCredited) steps.push("Their friend who referred them earned 250 points.");
  if (guest.visitCount === 1) steps.push("First visit: the manager greets the table.");
  if (guest.birthdayThisMonth) steps.push("Birthday this month.");
  if (guest.anniversaryThisMonth) steps.push("Anniversary this month.");
  if (level === "KNIGHT") steps.push(`${Math.min(result.year.visits, CHAMPION_VISITS)} of ${CHAMPION_VISITS} visits toward Champion.`);
  steps.push(`${guest.toNextReward} points to the next $20 reward.`);

  const earned = `+${b.points} points${b.double ? " (double points night)" : ""}`;
  revalidatePath("/admin/rewards");
  revalidatePath("/admin/dashboard");
  return {
    success: true,
    counted: result.visit.counted,
    upgradedTo: b.upgradedTo,
    pointsEarned: b.points,
    guest,
    message: lookup ? `Looked up: ${guest.levelName}, ${guest.points} points. No visit counted. ${steps.join(" ")}` : `${result.visit.counted ? `Checked in: visit ${guest.visitCount}, bill $${total.toFixed(2)}, ${earned}.` : `Already checked in today, so this visit is counted once. Added $${total.toFixed(2)} to tonight’s total: ${earned}.`} ${steps.join(" ")}`,
  };
}

/** Owner or GM changes an automatic offer: on or off, the offer, its cost, how long it lasts. */
export async function updateOfferRule(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("settings.manage");
  if (!record(value) || typeof value.key !== "string") return { success: false, message: "Pick an offer." };
  const prisma = getPrisma();
  const rule = await prisma.offerRule.findUnique({ where: { key: value.key } });
  if (!rule) return { success: false, message: "That offer does not exist." };
  const offer = cleanText(value.offer, 160);
  if (!offer) return { success: false, message: "Write what the guest gets." };
  const cost = Number(cleanText(value.cost, 12) || 0);
  if (!Number.isFinite(cost) || cost < 0 || cost > 1000) return { success: false, message: "Cost must be between $0 and $1,000." };
  const validDays = Number(cleanText(value.validDays, 4) || 0);
  if (!Number.isInteger(validDays) || validDays < 0 || validDays > 365) return { success: false, message: "Good for must be 0 to 365 days." };
  const minText = cleanText(value.minSpend, 12);
  const minSpend = minText === "" ? null : Number(minText);
  if (minSpend !== null && (!Number.isFinite(minSpend) || minSpend < 0 || minSpend > 10000)) return { success: false, message: "Minimum bill must be a dollar amount." };
  let days: string | null = rule.days;
  if (rule.key === "double_points") {
    const picked = Array.isArray(value.days) ? value.days.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) : [];
    days = [...new Set(picked)].sort().join(",") || null;
  }
  const points = rule.key === "referral" ? Math.max(0, Math.min(5000, Math.round(Number(value.points ?? rule.points ?? 0)))) : rule.points;
  await prisma.offerRule.update({
    where: { key: rule.key },
    data: { enabled: value.enabled === true, offer, cost, validDays, minSpend, days, points },
  });
  revalidatePath("/admin/rewards");
  return { success: true, message: `${rule.title} saved.` };
}

/** Owner or GM invites a guest to Pendragon, or removes the invitation. */
export async function setPendragonInvite(value: unknown): Promise<RewardActionResult> {
  await requireAdminPermission("settings.manage");
  if (!record(value)) return { success: false, message: "Enter a card number or mobile." };
  const query = cleanText(value.query, 40);
  const card = normalizeCardCode(query);
  const phone = card ? null : normalizePhone(query);
  if (!card && !phone) return { success: false, message: "Enter the guest's card number or full mobile." };
  const prisma = getPrisma();
  const guest = await prisma.guest.findUnique({ where: card ? { cardCode: card } : { phone: phone! } });
  if (!guest) return { success: false, message: "No guest found with that card or mobile." };
  const on = value.on === true;
  const outbox = newOutbox();
  await prisma.$transaction(async (tx) => {
    await tx.guest.update({
      where: { id: guest.id },
      data: on ? { pendragonInvite: true } : { pendragonInvite: false, level: "KNIGHT", levelUntil: null },
    });
    await evaluateLevel(tx, guest.id, outbox);
  });
  await sendOfferEmails(outbox);
  revalidatePath("/admin/rewards");
  return {
    success: true,
    message: on
      ? `${guest.name ?? "The guest"} is now a Pendragon. The welcome offer was emailed and the GM has a task to call them.`
      : `${guest.name ?? "The guest"} is no longer a Pendragon by invitation. Their level now follows what they earn.`,
  };
}

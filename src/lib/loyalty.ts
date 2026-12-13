import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import { generateRewardCode } from "@/lib/rewards";
import { venueDateTime } from "@/lib/tasks";
import { venueToday } from "@/lib/tonight";
import { CHAMPION_VISITS, formatCardCode, levelEndFor, yearStart } from "@/lib/visits";
import { sendGuestEmail } from "@/lib/email";
import { asLevel, currentLevel, LEVELS, levelName, type Level } from "@/lib/levels";

export { asLevel, currentLevel, LEVELS, levelName, type Level };

/**
 * Camelot Rewards rules.
 * Knight (everyone), Champion (5 visits or 1,000 points in a calendar year),
 * Pendragon ($5,000 spent in a calendar year, or by invitation).
 * Points per $1 by level, a $20 reward every 500 points, and the automatic offers in offer_rules.
 */
export const REWARD_POINTS = 500;
export const CHAMPION_POINTS = 1000;
export const PENDRAGON_SPEND = 5000;
export const MISS_YOU_DAYS = 45;
export const MISS_YOU_REPEAT_DAYS = 90;
export const POINTS_LIFE_MONTHS = 12;
export const POINTS_REMINDER_DAYS = 30;
export const CHAMPION_SURPRISE_COUNT = 5;

type Tx = Prisma.TransactionClient;
/** Offers created inside a transaction; their emails are sent once it commits. */
export type Outbox = { cardIds: string[] };
export const newOutbox = (): Outbox => ({ cardIds: [] });

const DAY = 86_400_000;

function endOfMonth(todayIso: string) {
  const y = Number(todayIso.slice(0, 4));
  const m = Number(todayIso.slice(5, 7));
  return venueDateTime(new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10), "23:59");
}

function endOfQuarter(todayIso: string) {
  const y = Number(todayIso.slice(0, 4));
  const q = Math.ceil(Number(todayIso.slice(5, 7)) / 3);
  return venueDateTime(new Date(Date.UTC(y, q * 3, 0)).toISOString().slice(0, 10), "23:59");
}

function weekday(todayIso: string) {
  return new Date(`${todayIso}T12:00:00Z`).getUTCDay();
}

export async function getRule(tx: Tx, key: string) {
  return tx.offerRule.findUnique({ where: { key } });
}

/** Double points tonight? Owner or GM sets the nights on the double points rule. */
export async function isDoublePointsNight(tx: Tx, todayIso = venueToday().iso) {
  const rule = await getRule(tx, "double_points");
  if (!rule?.enabled || !rule.days) return false;
  return rule.days.split(",").map((d) => Number(d.trim())).includes(weekday(todayIso));
}

/**
 * Puts an automatic offer in the guest's account. issueKey stops it being given twice.
 * Returns true when a new offer was created.
 */
export async function issueOffer(tx: Tx, guestId: string, ruleKey: string, issueKey: string, outbox: Outbox, todayIso = venueToday().iso) {
  const rule = await getRule(tx, ruleKey);
  if (!rule?.enabled) return false;
  const now = new Date();
  const expiresAt =
    rule.validDays > 0
      ? new Date(now.getTime() + rule.validDays * DAY)
      : ruleKey === "pendragon_quarterly"
        ? endOfQuarter(todayIso)
        : endOfMonth(todayIso);
  const id = randomUUID();
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const created = await tx.rewardCard.createMany({
      data: [{
        id,
        code: generateRewardCode(randomBytes),
        kind: ruleKey,
        offer: rule.offer,
        offerCost: rule.cost,
        minSpend: rule.minSpend,
        channel: "digital",
        guestId,
        issuedByName: "Camelot Rewards",
        expiresAt,
        issueKey,
      }],
      skipDuplicates: true,
    });
    if (created.count === 1) {
      outbox.cardIds.push(id);
      return true;
    }
    // Skipped: either this offer was already given (issueKey) or the random code was taken.
    if (await tx.rewardCard.findUnique({ where: { issueKey }, select: { id: true } })) return false;
  }
  return false;
}

/** Adds points and turns every 500 into a $20 reward. */
export async function addPoints(tx: Tx, guestId: string, points: number, kind: string, note: string, outbox: Outbox) {
  if (points <= 0) return { rewards: 0 };
  const expiresAt = new Date();
  expiresAt.setMonth(expiresAt.getMonth() + POINTS_LIFE_MONTHS);
  await tx.guestPoints.create({ data: { id: randomUUID(), guestId, points, kind, note, remaining: points, expiresAt } });
  await tx.guest.update({ where: { id: guestId }, data: { pointsBalance: { increment: points } } });
  return { rewards: await convertRewards(tx, guestId, outbox) };
}

/** Uses the oldest points first, 500 at a time, for $20 rewards. */
export async function convertRewards(tx: Tx, guestId: string, outbox: Outbox) {
  const rule = await getRule(tx, "points_reward");
  if (!rule?.enabled) return 0;
  let made = 0;
  for (;;) {
    const guest = await tx.guest.findUniqueOrThrow({ where: { id: guestId }, select: { pointsBalance: true } });
    if (guest.pointsBalance < REWARD_POINTS) break;
    let need = REWARD_POINTS;
    const rows = await tx.guestPoints.findMany({ where: { guestId, remaining: { gt: 0 } }, orderBy: { createdAt: "asc" } });
    for (const row of rows) {
      if (need === 0) break;
      const take = Math.min(row.remaining, need);
      await tx.guestPoints.update({ where: { id: row.id }, data: { remaining: { decrement: take } } });
      need -= take;
    }
    await tx.guestPoints.create({ data: { id: randomUUID(), guestId, points: -REWARD_POINTS, kind: "reward", note: rule.offer } });
    await tx.guest.update({ where: { id: guestId }, data: { pointsBalance: { decrement: REWARD_POINTS } } });
    await issueOffer(tx, guestId, "points_reward", `pr:${guestId}:${randomUUID()}`, outbox);
    made += 1;
  }
  return made;
}

/** Progress this calendar year: visits, points earned on bills, and spend. */
export async function yearProgress(tx: Tx, guestId: string, todayIso = venueToday().iso) {
  const start = yearStart(todayIso);
  const pointsFrom = venueDateTime(start.toISOString().slice(0, 10), "00:00");
  const [visits, points, spend] = await Promise.all([
    tx.guestVisit.count({ where: { guestId, visitDate: { gte: start } } }),
    tx.guestPoints.aggregate({ where: { guestId, kind: { in: ["bill", "bonus"] }, createdAt: { gte: pointsFrom } }, _sum: { points: true } }),
    tx.guestVisit.aggregate({ where: { guestId, visitDate: { gte: start } }, _sum: { spend: true } }),
  ]);
  return { visits, points: points._sum.points ?? 0, spend: Number(spend._sum.spend ?? 0) };
}

/** Moves the guest up a level when they qualify, renews a level they earned again, and drops one that ran out. */
export async function evaluateLevel(tx: Tx, guestId: string, outbox: Outbox, todayIso = venueToday().iso) {
  const guest = await tx.guest.findUniqueOrThrow({ where: { id: guestId } });
  // The level the guest actually holds (an invitation that was just given has not been applied yet).
  const now = currentLevel({ level: guest.level, levelUntil: guest.levelUntil });
  const p = await yearProgress(tx, guestId, todayIso);
  const target: Level =
    guest.pendragonInvite || p.spend >= PENDRAGON_SPEND
      ? "PENDRAGON"
      : p.visits >= CHAMPION_VISITS || p.points >= CHAMPION_POINTS
        ? "CHAMPION"
        : "KNIGHT";
  const until = levelEndFor(todayIso);
  const name = guest.name ?? "This guest";
  let upgradedTo: Level | null = null;

  if (LEVELS[target].rank > LEVELS[now].rank) {
    await tx.guest.update({ where: { id: guestId }, data: { level: target, levelSince: new Date(), levelUntil: until } });
    upgradedTo = target;
    const yearKey = todayIso.slice(0, 4);
    if (target === "CHAMPION") {
      await issueOffer(tx, guestId, "champion_reached", `champion_reached:${guestId}:${yearKey}`, outbox, todayIso);
      await tx.staffTask.createMany({
        data: [{
          id: randomUUID(),
          title: `Hand ${name} their silver Champion card`,
          details: `${name} just became a Champion (${CHAMPION_VISITS} visits or ${CHAMPION_POINTS.toLocaleString("en-US")} points this year). Present the silver card at the table and thank them. Champion lasts through Dec 31, ${until.getUTCFullYear()}.`,
          kind: "champion",
          role: "Manager",
          dueAt: venueDateTime(todayIso, "23:59"),
          sourceKey: `champion:${guestId}:${yearKey}`,
          link: "/admin/rewards",
          createdByName: "Camelot Rewards",
        }],
        skipDuplicates: true,
      });
    } else {
      await issueOffer(tx, guestId, "pendragon_reached", `pendragon_reached:${guestId}:${yearKey}`, outbox, todayIso);
      const due = new Date(Date.now() + 2 * DAY);
      await tx.staffTask.createMany({
        data: [{
          id: randomUUID(),
          title: `Call ${name}: new Pendragon`,
          details: `${name} is now a Pendragon${guest.pendragonInvite ? " by invitation" : ` ($${Math.round(p.spend).toLocaleString("en-US")} spent this year)`}. Call within 2 days to thank them, introduce their personal host, and arrange the metal Pendragon card.`,
          kind: "pendragon",
          role: "GM",
          dueAt: due,
          sourceKey: `pendragon:${guestId}:${yearKey}`,
          link: "/admin/rewards",
          createdByName: "Camelot Rewards",
        }],
        skipDuplicates: true,
      });
    }
  } else if (target === now && now !== "KNIGHT" && (!guest.levelUntil || guest.levelUntil < until)) {
    // Earned the same level again this year: it lasts another year.
    await tx.guest.update({ where: { id: guestId }, data: { level: now, levelUntil: until } });
  } else if (guest.level !== now) {
    // The level's year ran out: back to Knight until they earn it again.
    await tx.guest.update({ where: { id: guestId }, data: { level: now } });
  }
  return { upgradedTo, level: upgradedTo ?? now, year: p };
}

/**
 * A paid bill: points at the guest's level rate (doubled on double points nights),
 * the referral bonus on a referred guest's first bill, then the level check.
 */
export async function postBill(tx: Tx, guestId: string, total: number, outbox: Outbox, todayIso = venueToday().iso) {
  const guest = await tx.guest.findUniqueOrThrow({ where: { id: guestId } });
  const level = currentLevel(guest);
  const double = await isDoublePointsNight(tx, todayIso);
  const points = Math.floor(total) * LEVELS[level].rate * (double ? 2 : 1);
  const before = outbox.cardIds.length;
  await addPoints(tx, guestId, points, "bill", `Bill $${total.toFixed(2)}${double ? " · double points night" : ""}`, outbox);
  const rewardsEarned = outbox.cardIds.length - before;

  let referrerCredited = false;
  if (guest.referredById && !guest.referralCredited) {
    const rule = await getRule(tx, "referral");
    if (rule?.enabled && rule.points) {
      const referrer = await tx.guest.findUnique({ where: { id: guest.referredById }, select: { id: true } });
      if (referrer) {
        await addPoints(tx, referrer.id, rule.points, "referral", `Brought ${guest.name ?? "a friend"}`, outbox);
        referrerCredited = true;
      }
    }
    await tx.guest.update({ where: { id: guestId }, data: { referralCredited: true } });
  }

  const result = await evaluateLevel(tx, guestId, outbox, todayIso);
  return { points, double, rate: LEVELS[level].rate, rewardsEarned, referrerCredited, ...result };
}

/** Birthday, anniversary, "we miss you" and the Pendragon quarterly bottle, for one guest. */
export async function guestDateOffers(tx: Tx, guestId: string, outbox: Outbox, todayIso = venueToday().iso) {
  const guest = await tx.guest.findUniqueOrThrow({ where: { id: guestId } });
  const month = Number(todayIso.slice(5, 7));
  const year = todayIso.slice(0, 4);
  if (guest.birthMonth === month) await issueOffer(tx, guestId, "birthday", `birthday:${guestId}:${year}`, outbox, todayIso);
  if (guest.anniversaryMonth === month) await issueOffer(tx, guestId, "anniversary", `anniversary:${guestId}:${year}`, outbox, todayIso);
  if (guest.lastVisitAt && Date.now() - guest.lastVisitAt.getTime() > MISS_YOU_DAYS * DAY) {
    const recent = await tx.rewardCard.count({
      where: { guestId, kind: "miss_you", issuedAt: { gt: new Date(Date.now() - MISS_YOU_REPEAT_DAYS * DAY) } },
    });
    if (!recent) await issueOffer(tx, guestId, "miss_you", `miss_you:${guestId}:${todayIso}`, outbox, todayIso);
  }
  if (currentLevel(guest) === "PENDRAGON") {
    const q = Math.ceil(month / 3);
    await issueOffer(tx, guestId, "pendragon_quarterly", `pendragon_quarterly:${guestId}:${year}Q${q}`, outbox, todayIso);
  }
}

/** Expires points older than 12 months. Returns guests to remind about points expiring within 30 days. */
export async function expirePoints(tx: Tx, guestId: string) {
  const now = new Date();
  const expired = await tx.guestPoints.findMany({ where: { guestId, remaining: { gt: 0 }, expiresAt: { lte: now } } });
  let total = 0;
  for (const row of expired) {
    total += row.remaining;
    await tx.guestPoints.update({ where: { id: row.id }, data: { remaining: 0 } });
  }
  if (total) {
    await tx.guestPoints.create({ data: { id: randomUUID(), guestId, points: -total, kind: "expired", note: "Points older than 12 months" } });
    await tx.guest.update({ where: { id: guestId }, data: { pointsBalance: { decrement: total } } });
  }
  const soon = await tx.guestPoints.findMany({
    where: { guestId, remaining: { gt: 0 }, remindedAt: null, expiresAt: { lte: new Date(now.getTime() + POINTS_REMINDER_DAYS * DAY) } },
  });
  if (!soon.length) return null;
  await tx.guestPoints.updateMany({ where: { id: { in: soon.map((r) => r.id) } }, data: { remindedAt: now } });
  const first = soon.reduce((a, b) => ((a.expiresAt ?? now) < (b.expiresAt ?? now) ? a : b));
  return { points: soon.reduce((sum, r) => sum + r.remaining, 0), date: first.expiresAt ?? now };
}

const OFFER_REASON: Record<string, string> = {
  points_reward: `Your points reached ${REWARD_POINTS}`,
  first_visit: "Welcome to Camelot Rewards",
  birthday: "Happy birthday month",
  anniversary: "Happy anniversary month",
  miss_you: "We haven't seen you in a while",
  champion_reached: "You're now a Camelot Champion",
  champion_surprise: "A surprise for one of our Champions",
  pendragon_reached: "You're now a Camelot Pendragon",
  pendragon_quarterly: "Your Pendragon gift for this quarter",
  staff: "A gift from the Camelot team",
};

function siteUrl() {
  return (process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/** Emails every offer in the outbox to its guest. A failed email never undoes the offer. */
export async function sendOfferEmails(outbox: Outbox) {
  if (!outbox.cardIds.length) return;
  const cards = await getPrisma().rewardCard.findMany({
    where: { id: { in: outbox.cardIds } },
    include: { guest: { select: { name: true, email: true, cardCode: true } } },
  });
  for (const card of cards) {
    if (!card.guest?.email) continue;
    const until = card.expiresAt.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/Los_Angeles" });
    const reason = OFFER_REASON[card.kind] ?? OFFER_REASON.staff;
    try {
      await sendGuestEmail({
        to: card.guest.email,
        subject: card.kind === "points_reward" ? "You've earned $20 at Camelot" : `${reason}: ${card.offer}`,
        text: [
          `Hi ${card.guest.name ?? "there"},`,
          "",
          `${reason}, so this is now on your Camelot card:`,
          "",
          `${card.offer}`,
          `Good until ${until}${card.minSpend ? ` on any bill of $${Number(card.minSpend).toFixed(0)} or more` : ""}. Code ${card.code}.`,
          "",
          `Show your card (${formatCardCode(card.guest.cardCode)}) when you pay and the host applies it.`,
          `See everything on your card: ${siteUrl()}/customer/rewards`,
        ].join("\n"),
      });
    } catch (error) {
      console.error("Could not send offer email.", error);
    }
  }
}

/**
 * The nightly run: expires old points, drops levels whose year ran out, gives birthday,
 * anniversary, "we miss you" and Pendragon quarterly offers, and once a month picks the
 * Champion surprise. Safe to run more than once a day: every offer has an issue key.
 */
export async function runDailyRewards(todayIso = venueToday().iso) {
  const prisma = getPrisma();
  const guests = await prisma.guest.findMany({ select: { id: true } });
  const outbox = newOutbox();
  const reminders: { guestId: string; points: number; date: Date }[] = [];
  for (const { id } of guests) {
    await prisma.$transaction(async (tx) => {
      const reminder = await expirePoints(tx, id);
      if (reminder) reminders.push({ guestId: id, ...reminder });
      await evaluateLevel(tx, id, outbox, todayIso);
      await guestDateOffers(tx, id, outbox, todayIso);
    });
  }

  // Champion surprise: once a month, a few Champions picked at random.
  const monthKey = todayIso.slice(0, 7);
  const alreadyPicked = await prisma.rewardCard.count({ where: { kind: "champion_surprise", issueKey: { startsWith: `champion_surprise:${monthKey}:` } } });
  if (!alreadyPicked) {
    const champions = (await prisma.guest.findMany({ where: { level: "CHAMPION" } })).filter((g) => currentLevel(g) === "CHAMPION");
    const picked = champions.sort(() => Math.random() - 0.5).slice(0, CHAMPION_SURPRISE_COUNT);
    for (const guest of picked) {
      await prisma.$transaction((tx) => issueOffer(tx, guest.id, "champion_surprise", `champion_surprise:${monthKey}:${guest.id}`, outbox, todayIso));
    }
  }

  await sendOfferEmails(outbox);
  for (const reminder of reminders) {
    const guest = await prisma.guest.findUnique({ where: { id: reminder.guestId }, select: { name: true, email: true, pointsBalance: true } });
    if (!guest?.email) continue;
    try {
      await sendGuestEmail({
        to: guest.email,
        subject: "Your Camelot points expire soon",
        text: [
          `Hi ${guest.name ?? "there"},`,
          "",
          `${reminder.points} of your points expire on ${reminder.date.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/Los_Angeles" })}.`,
          `You have ${guest.pointsBalance} points now. Every ${REWARD_POINTS} points becomes a $20 reward.`,
          "",
          `See your card: ${siteUrl()}/customer/rewards`,
        ].join("\n"),
      });
    } catch (error) {
      console.error("Could not send points reminder.", error);
    }
  }
  return { guests: guests.length, offers: outbox.cardIds.length, reminders: reminders.length };
}

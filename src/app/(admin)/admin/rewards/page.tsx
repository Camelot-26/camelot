import { adminCan } from "@/lib/authorization";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminRewards, type OfferRuleRow, type RewardCardRow, type RewardStats } from "@/components/admin/admin-rewards";
import { currentLevel } from "@/lib/levels";
import { getPrisma } from "@/lib/prisma";
import { formatPhone } from "@/lib/rewards";

export const instant = false;

export default function AdminRewardsPage() {
  return (
    <AdminPermissionBoundary permission="rewards.view">
      <RewardsContent />
    </AdminPermissionBoundary>
  );
}

const STAFF_LABEL = "Given by staff";

async function RewardsContent() {
  const prisma = getPrisma();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [cards, rules, guests, givenThisMonth, usedThisMonth] = await Promise.all([
    prisma.rewardCard.findMany({
      orderBy: { issuedAt: "desc" },
      take: 100,
      include: { guest: { select: { phone: true, name: true, visitCount: true } } },
    }),
    prisma.offerRule.findMany({ orderBy: { sort: "asc" } }),
    prisma.guest.findMany({ select: { level: true, levelUntil: true, pendragonInvite: true, pointsBalance: true, visitCount: true } }),
    prisma.rewardCard.count({ where: { issuedAt: { gte: monthStart } } }),
    prisma.rewardCard.aggregate({ where: { status: "REDEEMED", redeemedAt: { gte: monthStart } }, _count: { _all: true }, _sum: { offerCost: true } }),
  ]);

  const levels = guests.map((g) => currentLevel(g));
  const stats: RewardStats = {
    knights: levels.filter((l) => l === "KNIGHT").length,
    champions: levels.filter((l) => l === "CHAMPION").length,
    pendragons: levels.filter((l) => l === "PENDRAGON").length,
    pointsOutstanding: guests.reduce((sum, g) => sum + g.pointsBalance, 0),
    givenThisMonth,
    usedThisMonth: usedThisMonth._count._all,
    costThisMonth: Number(usedThisMonth._sum.offerCost ?? 0),
    regulars: guests.filter((g) => g.visitCount >= 3).length,
    guestsTotal: guests.length,
  };

  const titles = new Map(rules.map((rule) => [rule.key, rule.title]));
  const rows: RewardCardRow[] = cards.map((card) => ({
    id: card.id,
    code: card.code,
    type: card.kind === "staff" ? (card.gate ? `Visit ${card.gate} gift card` : STAFF_LABEL) : titles.get(card.kind) ?? card.kind,
    offer: card.offer,
    channel: card.channel,
    status: card.status === "ISSUED" && card.expiresAt < now ? "EXPIRED" : card.status,
    guest: card.guest
      ? `${card.guest.name ? `${card.guest.name} · ` : ""}${formatPhone(card.guest.phone)} (visit ${card.guest.visitCount})`
      : "Not linked",
    issuedBy: card.issuedByName ?? "—",
    issuedAt: card.issuedAt.toLocaleDateString("en-US"),
    expiresAt: card.expiresAt.toLocaleDateString("en-US"),
  }));

  const ruleRows: OfferRuleRow[] = rules.map((rule) => ({
    key: rule.key,
    title: rule.title,
    trigger: rule.trigger,
    offer: rule.offer,
    cost: Number(rule.cost),
    validDays: rule.validDays,
    minSpend: rule.minSpend === null ? null : Number(rule.minSpend),
    points: rule.points,
    days: rule.days ? rule.days.split(",").map(Number) : [],
    enabled: rule.enabled,
  }));

  const [[canManage], [canSetRules]] = await Promise.all([adminCan("rewards.manage"), adminCan("settings.manage")]);
  return <AdminRewards canManage={canManage} canSetRules={canSetRules} cards={rows} rules={ruleRows} stats={stats} />;
}

import { adminCan } from "@/lib/authorization";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminRewards, type RewardCardRow, type RewardGateStats } from "@/components/admin/admin-rewards";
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

async function RewardsContent() {
  const prisma = getPrisma();
  const now = new Date();

  const [cards, grouped, costs, guestsTotal, regulars] = await Promise.all([
    prisma.rewardCard.findMany({
      orderBy: { issuedAt: "desc" },
      take: 100,
      include: { guest: { select: { phone: true, name: true, visitCount: true } } },
    }),
    prisma.rewardCard.groupBy({ by: ["gate", "status"], _count: { _all: true } }),
    prisma.rewardCard.groupBy({
      by: ["gate"],
      where: { status: "REDEEMED" },
      _sum: { offerCost: true },
    }),
    prisma.guest.count(),
    prisma.guest.count({ where: { visitCount: { gte: 3 } } }),
  ]);

  const stats: RewardGateStats[] = [1, 2, 3].map((gate) => {
    const rows = grouped.filter((row) => row.gate === gate);
    const count = (status: string) =>
      rows.find((row) => row.status === status)?._count._all ?? 0;
    const redeemed = count("REDEEMED");
    const issued = count("ISSUED") + redeemed;
    const cost = Number(costs.find((row) => row.gate === gate)?._sum.offerCost ?? 0);
    return { gate, issued, redeemed, cost };
  });

  const rows: RewardCardRow[] = cards.map((card) => ({
    id: card.id,
    code: card.code,
    gate: card.gate,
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

  return (
    <AdminRewards canManage={(await adminCan("rewards.manage"))[0]} cards={rows} guestsTotal={guestsTotal} regulars={regulars} stats={stats} />
  );
}

import { adminCan } from "@/lib/authorization";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminOfferSettings } from "@/components/admin/admin-offer-settings";
import type { OfferRuleRow } from "@/components/admin/admin-rewards";
import { getPrisma } from "@/lib/prisma";

export const instant = false;

export default function RewardSettingsPage() {
  return (
    <AdminPermissionBoundary permission="settings.view">
      <RewardSettings />
    </AdminPermissionBoundary>
  );
}

async function RewardSettings() {
  const rules = await getPrisma().offerRule.findMany({ orderBy: { sort: "asc" } });
  const rows: OfferRuleRow[] = rules.map((rule) => ({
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
  const [canEdit] = await adminCan("settings.manage");
  return <AdminOfferSettings canEdit={canEdit} rules={rows} />;
}

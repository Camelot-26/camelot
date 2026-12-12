import { adminCan } from "@/lib/authorization";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminFoodSafety } from "@/components/admin/admin-food-safety";
import { getPrisma } from "@/lib/prisma";
import { VENUE_TIME_ZONE } from "@/lib/tonight";
import { formatPhone } from "@/lib/rewards";

export const instant = false;

export default function AdminFoodSafetyPage() {
  return (
    <AdminPermissionBoundary permission="foodSafety.view">
      <FoodSafetyContent />
    </AdminPermissionBoundary>
  );
}

function when(value: Date) {
  return value.toLocaleString("en-US", { timeZone: VENUE_TIME_ZONE, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function thirtyDaysAgo() {
  return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
}

async function FoodSafetyContent() {
  const prisma = getPrisma();
  const since = thirtyDaysAgo();
  const [deliveries, temps, comps, compTotal] = await Promise.all([
    prisma.deliveryLog.findMany({ orderBy: { receivedAt: "desc" }, take: 100 }),
    prisma.temperatureLog.findMany({ orderBy: { recordedAt: "desc" }, take: 150 }),
    prisma.compLog.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.compLog.aggregate({ where: { createdAt: { gte: since } }, _sum: { amount: true }, _count: true }),
  ]);
  const [canLog, canComp] = await adminCan("foodSafety.manage", "comps.manage");
  return (
    <AdminFoodSafety
      deliveries={deliveries.map((row) => ({
        id: row.id, when: when(row.receivedAt), supplier: row.supplier, invoice: row.invoiceNumber, items: row.items,
        temp: row.coldTempF === null ? null : Number(row.coldTempF), frozenOk: row.frozenOk, lots: row.lotAndDates,
        status: row.status, rejectReason: row.rejectReason, photoId: row.photoId, by: row.receivedByName,
      }))}
      temps={temps.map((row) => ({
        id: row.id, when: when(row.recordedAt), unit: row.unit, kind: row.kind, temp: Number(row.tempF),
        inRange: row.inRange, action: row.correctiveAction, photoId: row.photoId, by: row.recordedByName,
      }))}
      comps={comps.map((row) => ({
        id: row.id, when: when(row.createdAt), item: row.item, amount: Number(row.amount), reason: row.reason,
        details: row.details, guest: row.guestPhone ? formatPhone(row.guestPhone) : null, by: row.approvedByName,
      }))}
      compTotal30={Number(compTotal._sum.amount ?? 0)}
      compCount30={compTotal._count}
      canLog={canLog}
      canComp={canComp}
    />
  );
}

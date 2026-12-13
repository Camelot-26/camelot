import { adminCan } from "@/lib/authorization";
import { AdminPermissionBoundary } from "@/components/admin/admin-permission-boundary";
import { AdminInventory, type InventoryRow, type MovementRow } from "@/components/admin/admin-inventory";
import { getPrisma } from "@/lib/prisma";
import { venueToday } from "@/lib/tonight";

export const instant = false;

export default function AdminInventoryPage() {
  return (
    <AdminPermissionBoundary permission="inventory.view">
      <InventoryContent />
    </AdminPermissionBoundary>
  );
}

async function InventoryContent() {
  const prisma = getPrisma();
  const today = venueToday();
  const soon = new Date(`${today.iso}T00:00:00Z`);
  soon.setUTCDate(soon.getUTCDate() + 2);
  const [items, movements, lastCount, useBySoon] = await Promise.all([
    prisma.inventoryItem.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    prisma.inventoryMovement.findMany({ orderBy: { createdAt: "desc" }, take: 40, include: { item: { select: { name: true, unit: true } } } }),
    prisma.inventoryCount.findFirst({ orderBy: { createdAt: "desc" } }),
    prisma.inventoryMovement.findMany({
      where: { kind: "received", useBy: { lte: soon }, item: { active: true, onHand: { gt: 0 } } },
      orderBy: { useBy: "asc" },
      take: 20,
      include: { item: { select: { name: true, unit: true } } },
    }),
  ]);

  const rows: InventoryRow[] = items.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    unit: item.unit,
    barcode: item.barcode,
    supplier: item.supplier,
    storage: item.storage,
    parLevel: Number(item.parLevel),
    onHand: Number(item.onHand),
    unitCost: Number(item.unitCost),
  }));
  const history: MovementRow[] = movements.map((m) => ({
    id: m.id,
    item: m.item.name,
    unit: m.item.unit,
    kind: m.kind,
    quantity: Number(m.quantity),
    onHandAfter: Number(m.onHandAfter),
    note: m.note,
    by: m.byName,
    at: m.createdAt.toLocaleString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    useBy: m.useBy ? m.useBy.toISOString().slice(0, 10) : null,
  }));
  const [canManage] = await adminCan("inventory.manage");
  return (
    <AdminInventory
      canManage={canManage}
      history={history}
      items={rows}
      lastCount={lastCount ? { usageCost: Number(lastCount.usageCost), sales: lastCount.sales === null ? null : Number(lastCount.sales), at: lastCount.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric" }) } : null}
      useBySoon={useBySoon.map((m) => ({ id: m.id, item: m.item.name, useBy: m.useBy!.toISOString().slice(0, 10), quantity: Number(m.quantity), unit: m.item.unit }))}
    />
  );
}

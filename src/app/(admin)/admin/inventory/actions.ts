"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getAuth } from "@/lib/auth";
import { requireAdminPermission } from "@/lib/authorization";
import { getPrisma } from "@/lib/prisma";
import { venueDateTime } from "@/lib/tasks";
import { INVENTORY_CATEGORIES, INVENTORY_STORAGE, INVENTORY_UNITS, normalizeBarcode } from "@/lib/inventory";

export type InventoryResult = { success: true; message: string; itemId?: string } | { success: false; message: string };
export type ScannedItem = { id: string; name: string; unit: string; onHand: number; parLevel: number; unitCost: number; category: string } | null;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function text(value: unknown, max: number) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, max) : "";
}
function amount(value: unknown, { min = 0, max = 1_000_000 } = {}) {
  const raw = String(value ?? "").replace(/[$,\s]/g, "");
  if (raw === "") return null;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return NaN;
  return Math.round(parsed * 100) / 100;
}
async function staffName() {
  const session = await getAuth().api.getSession({ headers: await headers() });
  return session?.user.name ?? null;
}
function done(message: string, itemId?: string): InventoryResult {
  revalidatePath("/admin/inventory");
  return { success: true, message, itemId };
}

/** Add an item (by hand or from a scanned barcode) or change one. */
export async function saveInventoryItem(value: unknown): Promise<InventoryResult> {
  await requireAdminPermission("inventory.manage");
  if (!record(value)) return { success: false, message: "Enter the item." };
  const id = typeof value.id === "string" && value.id ? value.id : null;
  const name = text(value.name, 120);
  const category = text(value.category, 40);
  const unit = text(value.unit, 20);
  const storage = text(value.storage, 40) || null;
  const supplier = text(value.supplier, 120) || null;
  const barcode = normalizeBarcode(value.barcode);
  const parLevel = amount(value.parLevel) ?? 0;
  const unitCost = amount(value.unitCost, { max: 100_000 }) ?? 0;
  const startQty = amount(value.onHand) ?? 0;
  if (!name) return { success: false, message: "Enter the item name." };
  if (!(INVENTORY_CATEGORIES as readonly string[]).includes(category)) return { success: false, message: "Choose a category." };
  if (!(INVENTORY_UNITS as readonly string[]).includes(unit)) return { success: false, message: "Choose a unit." };
  if (storage && !(INVENTORY_STORAGE as readonly string[]).includes(storage)) return { success: false, message: "Choose where it is stored." };
  if ([parLevel, unitCost, startQty].some((n) => Number.isNaN(n))) return { success: false, message: "Use numbers for minimum, cost and quantity." };

  const prisma = getPrisma();
  if (barcode) {
    const taken = await prisma.inventoryItem.findUnique({ where: { barcode }, select: { id: true, name: true } });
    if (taken && taken.id !== id) return { success: false, message: `Barcode ${barcode} is already ${taken.name}.` };
  }
  const by = await staffName();
  if (id) {
    await prisma.inventoryItem.update({ where: { id }, data: { name, category, unit, storage, supplier, barcode, parLevel, unitCost } });
    return done(`${name} saved.`, id);
  }
  const newId = randomUUID();
  await prisma.$transaction(async (tx) => {
    await tx.inventoryItem.create({ data: { id: newId, name, category, unit, storage, supplier, barcode, parLevel, unitCost, onHand: startQty } });
    if (startQty) {
      await tx.inventoryMovement.create({ data: { id: randomUUID(), itemId: newId, kind: "count", quantity: startQty, onHandAfter: startQty, unitCost, note: "Starting stock", byName: by } });
    }
  });
  return done(`${name} added${startQty ? ` with ${startQty} ${unit} on hand` : ""}.`, newId);
}

/** A scanner (or the camera) read a barcode: find the item. */
export async function findInventoryBarcode(code: unknown): Promise<ScannedItem> {
  await requireAdminPermission("inventory.view");
  const barcode = normalizeBarcode(code);
  if (!barcode) return null;
  const item = await getPrisma().inventoryItem.findUnique({ where: { barcode } });
  if (!item || !item.active) return null;
  return { id: item.id, name: item.name, unit: item.unit, onHand: Number(item.onHand), parLevel: Number(item.parLevel), unitCost: Number(item.unitCost), category: item.category };
}

/**
 * Received, used or waste. Receiving can set a new unit cost and a use-by date;
 * a use-by date creates a Kitchen task to use or discard it in time.
 */
export async function moveInventory(value: unknown): Promise<InventoryResult> {
  await requireAdminPermission("inventory.manage");
  if (!record(value) || typeof value.itemId !== "string") return { success: false, message: "Pick an item." };
  const kind = text(value.kind, 20);
  if (!["received", "used", "waste"].includes(kind)) return { success: false, message: "Choose received, used or waste." };
  const qty = amount(value.quantity, { min: 0.01 });
  if (qty === null || Number.isNaN(qty)) return { success: false, message: "Enter how many." };
  const cost = kind === "received" ? amount(value.unitCost, { max: 100_000 }) : null;
  if (Number.isNaN(cost)) return { success: false, message: "Enter the cost as a number." };
  const useByText = kind === "received" ? text(value.useBy, 10) : "";
  if (useByText && !/^\d{4}-\d{2}-\d{2}$/.test(useByText)) return { success: false, message: "Choose a valid use-by date." };
  const note = text(value.note, 300) || null;
  const by = await staffName();
  const prisma = getPrisma();

  const item = await prisma.inventoryItem.findUnique({ where: { id: value.itemId } });
  if (!item) return { success: false, message: "That item no longer exists." };
  const change = kind === "received" ? qty : -qty;
  const onHandAfter = Math.max(0, Math.round((Number(item.onHand) + change) * 100) / 100);
  const movementId = randomUUID();
  await prisma.$transaction(async (tx) => {
    await tx.inventoryItem.update({ where: { id: item.id }, data: { onHand: onHandAfter, ...(cost !== null ? { unitCost: cost } : {}) } });
    await tx.inventoryMovement.create({
      data: {
        id: movementId, itemId: item.id, kind, quantity: change, onHandAfter,
        unitCost: kind === "received" ? (cost ?? item.unitCost) : item.unitCost,
        useBy: useByText ? new Date(`${useByText}T00:00:00Z`) : null, note, byName: by,
      },
    });
    if (useByText) {
      await tx.staffTask.createMany({
        data: [{
          id: randomUUID(),
          title: `Use or discard ${item.name} by ${new Date(`${useByText}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`,
          details: `${qty} ${item.unit} of ${item.name} received${note ? ` (${note})` : ""} with a use-by date of ${useByText}. Use it first, or discard it and record it as waste in Inventory.`,
          kind: "inventory",
          role: "Kitchen",
          dueAt: venueDateTime(useByText, "10:00"),
          sourceKey: `useby:${movementId}`,
          link: "/admin/inventory",
          createdByName: "Inventory",
        }],
        skipDuplicates: true,
      });
    }
  });
  const word = kind === "received" ? "Received" : kind === "used" ? "Used" : "Wasted";
  const low = onHandAfter < Number(item.parLevel) ? ` Below the minimum of ${Number(item.parLevel)}: it is on the reorder list.` : "";
  return done(`${word} ${qty} ${item.unit} of ${item.name}. ${onHandAfter} on hand.${low}`, item.id);
}

/**
 * The weekly count. Each counted quantity replaces what the system had; the difference is recorded.
 * Usage since the last count = last count + received - counted, valued at each item's cost.
 * Sales (typed in until the POS is connected) give the food and drink cost %.
 */
export async function saveInventoryCount(value: unknown): Promise<InventoryResult> {
  await requireAdminPermission("inventory.manage");
  if (!record(value) || !Array.isArray(value.counts)) return { success: false, message: "Enter the counts." };
  const sales = amount(value.sales, { max: 10_000_000 });
  if (Number.isNaN(sales)) return { success: false, message: "Enter sales as a number." };
  const counts = value.counts
    .filter(record)
    .map((row) => ({ itemId: typeof row.itemId === "string" ? row.itemId : "", counted: amount(row.counted) }))
    .filter((row) => row.itemId && row.counted !== null && !Number.isNaN(row.counted)) as { itemId: string; counted: number }[];
  if (!counts.length) return { success: false, message: "Enter at least one count." };
  const by = await staffName();
  const prisma = getPrisma();

  let usageCost = 0;
  await prisma.$transaction(async (tx) => {
    for (const row of counts) {
      const item = await tx.inventoryItem.findUnique({ where: { id: row.itemId } });
      if (!item) continue;
      const lastCount = await tx.inventoryMovement.findFirst({ where: { itemId: item.id, kind: "count" }, orderBy: { createdAt: "desc" } });
      if (lastCount) {
        const received = await tx.inventoryMovement.aggregate({ where: { itemId: item.id, kind: "received", createdAt: { gt: lastCount.createdAt } }, _sum: { quantity: true } });
        const used = Number(lastCount.onHandAfter) + Number(received._sum.quantity ?? 0) - row.counted;
        if (used > 0) usageCost += used * Number(item.unitCost);
      }
      await tx.inventoryItem.update({ where: { id: item.id }, data: { onHand: row.counted } });
      await tx.inventoryMovement.create({
        data: { id: randomUUID(), itemId: item.id, kind: "count", quantity: Math.round((row.counted - Number(item.onHand)) * 100) / 100, onHandAfter: row.counted, unitCost: item.unitCost, note: "Weekly count", byName: by },
      });
    }
    await tx.inventoryCount.create({ data: { id: randomUUID(), usageCost: Math.round(usageCost * 100) / 100, sales, items: counts.length, byName: by } });
  }, { timeout: 30_000 });
  const pct = sales ? ` That is ${((usageCost / sales) * 100).toFixed(1)}% of $${sales.toLocaleString("en-US")} sales.` : "";
  return done(`Count saved for ${counts.length} items. Used since the last count: $${usageCost.toFixed(2)}.${pct}`);
}

/** Take an item off the list (its history is kept). */
export async function archiveInventoryItem(value: unknown): Promise<InventoryResult> {
  await requireAdminPermission("inventory.manage");
  if (!record(value) || typeof value.id !== "string") return { success: false, message: "Pick an item." };
  const item = await getPrisma().inventoryItem.update({ where: { id: value.id }, data: { active: false, barcode: null } });
  return done(`${item.name} removed from the list.`);
}

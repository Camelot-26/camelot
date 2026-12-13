-- Inventory: items (by hand or barcode), stock movements, weekly counts.
CREATE TABLE "inventory_items" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "unit" TEXT NOT NULL,
  "barcode" TEXT,
  "supplier" TEXT,
  "storage" TEXT,
  "par_level" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "on_hand" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "unit_cost" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_items_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "inventory_items_barcode_key" ON "inventory_items"("barcode");
CREATE INDEX "inventory_items_category_active_idx" ON "inventory_items"("category", "active");

CREATE TABLE "inventory_movements" (
  "id" TEXT NOT NULL,
  "item_id" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "quantity" DECIMAL(12,2) NOT NULL,
  "on_hand_after" DECIMAL(12,2) NOT NULL,
  "unit_cost" DECIMAL(10,2),
  "use_by" DATE,
  "note" TEXT,
  "by_name" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "inventory_movements_item_id_created_at_idx" ON "inventory_movements"("item_id", "created_at");
CREATE INDEX "inventory_movements_use_by_idx" ON "inventory_movements"("use_by");
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "inventory_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "inventory_counts" (
  "id" TEXT NOT NULL,
  "usage_cost" DECIMAL(12,2) NOT NULL,
  "sales" DECIMAL(12,2),
  "items" INTEGER NOT NULL,
  "by_name" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_counts_pkey" PRIMARY KEY ("id")
);

-- Who can use it: GM, Manager and Kitchen receive and count; Server / Bar can see stock.
UPDATE "admin_role" SET "permissions" = array_append("permissions", 'inventory.manage') WHERE "name" IN ('GM', 'Manager', 'Kitchen') AND NOT ('inventory.manage' = ANY("permissions"));
UPDATE "admin_role" SET "permissions" = array_append("permissions", 'inventory.view') WHERE "name" = 'Server / Bar' AND NOT ('inventory.view' = ANY("permissions"));

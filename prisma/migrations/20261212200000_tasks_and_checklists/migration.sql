-- CreateEnum
CREATE TYPE "StaffTaskStatus" AS ENUM ('OPEN', 'DONE', 'CANCELLED');

-- CreateTable
CREATE TABLE "proof_photos" (
    "id" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "taken_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "proof_photos_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "staff_tasks" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'manual',
    "role" TEXT NOT NULL,
    "due_at" TIMESTAMP(3) NOT NULL,
    "status" "StaffTaskStatus" NOT NULL DEFAULT 'OPEN',
    "requires_photo" BOOLEAN NOT NULL DEFAULT false,
    "source_key" TEXT,
    "link" TEXT,
    "completed_at" TIMESTAMP(3),
    "completed_by" TEXT,
    "completed_by_name" TEXT,
    "completion_note" TEXT,
    "photo_id" TEXT,
    "created_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "staff_tasks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "checklist_templates" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "due_time" VARCHAR(5) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "checklist_templates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "checklist_template_items" (
    "id" TEXT NOT NULL,
    "template_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "requires_photo" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "checklist_template_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_tasks_source_key_key" ON "staff_tasks"("source_key");
CREATE INDEX "staff_tasks_status_due_at_idx" ON "staff_tasks"("status", "due_at");
CREATE INDEX "staff_tasks_role_status_idx" ON "staff_tasks"("role", "status");
CREATE INDEX "checklist_template_items_template_id_sort_order_idx" ON "checklist_template_items"("template_id", "sort_order");

-- AddForeignKey
ALTER TABLE "staff_tasks" ADD CONSTRAINT "staff_tasks_photo_id_fkey" FOREIGN KEY ("photo_id") REFERENCES "proof_photos"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "checklist_template_items" ADD CONSTRAINT "checklist_template_items_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "checklist_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Starter checklists (editable in Admin → Tasks → Checklists)
INSERT INTO "checklist_templates" ("id", "name", "role", "due_time", "sort_order", "updated_at") VALUES
  ('tpl-opening', 'Opening', 'Manager', '16:00', 1, CURRENT_TIMESTAMP),
  ('tpl-closing', 'Closing', 'Manager', '23:59', 2, CURRENT_TIMESTAMP);
INSERT INTO "checklist_template_items" ("id", "template_id", "label", "requires_photo", "sort_order") VALUES
  ('tpl-open-1', 'tpl-opening', 'Walk-in and reach-in temperatures recorded (41°F or below)', true, 1),
  ('tpl-open-2', 'tpl-opening', 'Dish machine sanitizer tested', false, 2),
  ('tpl-open-3', 'tpl-opening', 'Restrooms clean and stocked', false, 3),
  ('tpl-open-4', 'tpl-opening', 'Host stand ready: tonight''s bookings reviewed, gift cards stocked', false, 4),
  ('tpl-open-5', 'tpl-opening', 'Bar set: ice, garnish, backup bottles', false, 5),
  ('tpl-close-1', 'tpl-closing', 'Cook line cleaned and sanitized', true, 1),
  ('tpl-close-2', 'tpl-closing', 'Food labeled, dated and stored; walk-in door closed', true, 2),
  ('tpl-close-3', 'tpl-closing', 'Cash counted and dropped', false, 3),
  ('tpl-close-4', 'tpl-closing', 'Equipment, lights and stage gear off', false, 4),
  ('tpl-close-5', 'tpl-closing', 'Doors locked and alarm set', false, 5);

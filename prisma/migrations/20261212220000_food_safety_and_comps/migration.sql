CREATE TABLE "delivery_logs" (
    "id" TEXT NOT NULL,
    "supplier" TEXT NOT NULL,
    "invoice_number" TEXT,
    "items" TEXT NOT NULL,
    "cold_temp_f" DECIMAL(5,1),
    "frozen_ok" BOOLEAN,
    "lot_and_dates" TEXT,
    "status" TEXT NOT NULL,
    "reject_reason" TEXT,
    "photo_id" TEXT,
    "received_by_name" TEXT,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "delivery_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "delivery_logs_received_at_idx" ON "delivery_logs"("received_at");
CREATE INDEX "delivery_logs_supplier_idx" ON "delivery_logs"("supplier");

CREATE TABLE "temperature_logs" (
    "id" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "temp_f" DECIMAL(5,1) NOT NULL,
    "in_range" BOOLEAN NOT NULL,
    "corrective_action" TEXT,
    "photo_id" TEXT,
    "recorded_by_name" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "temperature_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "temperature_logs_recorded_at_idx" ON "temperature_logs"("recorded_at");
CREATE INDEX "temperature_logs_in_range_recorded_at_idx" ON "temperature_logs"("in_range", "recorded_at");

CREATE TABLE "comp_logs" (
    "id" TEXT NOT NULL,
    "item" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "guest_phone" TEXT,
    "approved_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "comp_logs_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "comp_logs_created_at_idx" ON "comp_logs"("created_at");
CREATE INDEX "comp_logs_reason_idx" ON "comp_logs"("reason");

CREATE TABLE "shows" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "price_note" TEXT,
    "image" TEXT,
    "capacity" INTEGER,
    "presale_at" TIMESTAMP(3),
    "on_sale_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "created_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "shows_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "shows_status_starts_at_idx" ON "shows"("status", "starts_at");

CREATE TABLE "seat_requests" (
    "id" TEXT NOT NULL,
    "show_id" TEXT NOT NULL,
    "guest_id" TEXT NOT NULL,
    "party_size" INTEGER NOT NULL,
    "is_member" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "seat_requests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "seat_requests_show_id_guest_id_key" ON "seat_requests"("show_id", "guest_id");
CREATE INDEX "seat_requests_show_id_status_idx" ON "seat_requests"("show_id", "status");
ALTER TABLE "seat_requests" ADD CONSTRAINT "seat_requests_show_id_fkey" FOREIGN KEY ("show_id") REFERENCES "shows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

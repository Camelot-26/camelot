CREATE TABLE "marketing_subscribers" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "source" TEXT NOT NULL DEFAULT 'admin',
    "is_subscribed" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "marketing_subscribers_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "marketing_subscribers_email_key" ON "marketing_subscribers"("email");
CREATE INDEX "marketing_subscribers_is_subscribed_created_at_idx" ON "marketing_subscribers"("is_subscribed", "created_at");

CREATE TABLE "opening_list_entries" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "party_size" INTEGER NOT NULL DEFAULT 1,
    "notes" TEXT,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "opening_list_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "opening_list_entries_status_created_at_idx" ON "opening_list_entries"("status", "created_at");
CREATE INDEX "opening_list_entries_email_idx" ON "opening_list_entries"("email");

CREATE TABLE "marketing_announcements" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "marketing_announcements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "marketing_announcements_is_published_published_at_idx" ON "marketing_announcements"("is_published", "published_at");

CREATE TABLE "reservation_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "reservations_enabled" BOOLEAN NOT NULL DEFAULT true,
    "booking_lead_time_hours" INTEGER NOT NULL DEFAULT 2,
    "booking_window_days" INTEGER NOT NULL DEFAULT 90,
    "max_party_size" INTEGER NOT NULL DEFAULT 12,
    "default_duration_minutes" INTEGER NOT NULL DEFAULT 120,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "reservation_settings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "venue_information" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "name" TEXT NOT NULL DEFAULT 'Camelot',
    "address" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "description" TEXT NOT NULL DEFAULT '',
    "opening_hours" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "venue_information_pkey" PRIMARY KEY ("id")
);

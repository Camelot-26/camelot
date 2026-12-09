CREATE TABLE "notification_settings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "booking_notifications" BOOLEAN NOT NULL DEFAULT true,
    "enquiry_notifications" BOOLEAN NOT NULL DEFAULT true,
    "event_notifications" BOOLEAN NOT NULL DEFAULT true,
    "followup_notifications" BOOLEAN NOT NULL DEFAULT true,
    "email_notifications" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "notification_settings_pkey" PRIMARY KEY ("id")
);

CREATE TYPE "IntegrationConnectionStatus" AS ENUM ('UNKNOWN', 'CONNECTED', 'ERROR');
CREATE TYPE "ExternalReservationStatus" AS ENUM ('PENDING', 'CONFIRMED', 'SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW', 'UNKNOWN');
CREATE TYPE "IntegrationLogStatus" AS ENUM ('STARTED', 'SUCCEEDED', 'FAILED', 'RETRYING');

CREATE TABLE "integration_provider" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "integration_provider_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "integration_provider_code_key" ON "integration_provider"("code");

CREATE TABLE "integration_credential" (
  "id" TEXT NOT NULL,
  "provider_id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "client_id_encrypted" TEXT NOT NULL,
  "secret_encrypted" TEXT NOT NULL,
  "api_base_url" VARCHAR(500) NOT NULL,
  "venue_group_id" TEXT,
  "venue_id" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "connection_status" "IntegrationConnectionStatus" NOT NULL DEFAULT 'UNKNOWN',
  "last_tested_at" TIMESTAMP(3),
  "created_by_id" TEXT,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "integration_credential_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "integration_credential_provider_id_name_key" ON "integration_credential"("provider_id", "name");
CREATE INDEX "integration_credential_provider_id_enabled_idx" ON "integration_credential"("provider_id", "enabled");
CREATE INDEX "integration_credential_connection_status_idx" ON "integration_credential"("connection_status");
ALTER TABLE "integration_credential" ADD CONSTRAINT "integration_credential_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "integration_provider"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "integration_credential" ADD CONSTRAINT "integration_credential_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "integration_credential" ADD CONSTRAINT "integration_credential_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "external_reservation" (
  "id" TEXT NOT NULL,
  "integration_credential_id" TEXT NOT NULL,
  "provider_reservation_id" TEXT NOT NULL,
  "provider_reference" TEXT,
  "status" "ExternalReservationStatus" NOT NULL DEFAULT 'UNKNOWN',
  "reservation_at" TIMESTAMP(3) NOT NULL,
  "party_size" INTEGER NOT NULL,
  "guest_name" TEXT,
  "guest_email" TEXT,
  "guest_phone" TEXT,
  "notes" TEXT,
  "provider_data" JSONB,
  "last_synced_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "external_reservation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "external_reservation_credential_provider_id_key" ON "external_reservation"("integration_credential_id", "provider_reservation_id");
CREATE INDEX "external_reservation_reservation_at_status_idx" ON "external_reservation"("reservation_at", "status");
CREATE INDEX "external_reservation_status_reservation_at_idx" ON "external_reservation"("status", "reservation_at");
CREATE INDEX "external_reservation_provider_reference_idx" ON "external_reservation"("provider_reference");
ALTER TABLE "external_reservation" ADD CONSTRAINT "external_reservation_integration_credential_id_fkey" FOREIGN KEY ("integration_credential_id") REFERENCES "integration_credential"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "external_reservation_guest" (
  "id" TEXT NOT NULL,
  "external_reservation_id" TEXT NOT NULL,
  "first_name" TEXT,
  "last_name" TEXT,
  "email" TEXT,
  "phone" TEXT,
  "provider_guest_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "external_reservation_guest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "external_reservation_guest_external_reservation_id_idx" ON "external_reservation_guest"("external_reservation_id");
ALTER TABLE "external_reservation_guest" ADD CONSTRAINT "external_reservation_guest_external_reservation_id_fkey" FOREIGN KEY ("external_reservation_id") REFERENCES "external_reservation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "integration_sync_log" (
  "id" TEXT NOT NULL,
  "integration_credential_id" TEXT NOT NULL,
  "operation" VARCHAR(80) NOT NULL,
  "status" "IntegrationLogStatus" NOT NULL DEFAULT 'STARTED',
  "correlation_id" TEXT,
  "attempt" INTEGER NOT NULL DEFAULT 1,
  "duration_ms" INTEGER,
  "safe_summary" TEXT,
  "metadata" JSONB,
  "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completed_at" TIMESTAMP(3),
  CONSTRAINT "integration_sync_log_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "integration_sync_log_credential_started_at_idx" ON "integration_sync_log"("integration_credential_id", "started_at");
CREATE INDEX "integration_sync_log_status_started_at_idx" ON "integration_sync_log"("status", "started_at");
CREATE INDEX "integration_sync_log_correlation_id_idx" ON "integration_sync_log"("correlation_id");
ALTER TABLE "integration_sync_log" ADD CONSTRAINT "integration_sync_log_integration_credential_id_fkey" FOREIGN KEY ("integration_credential_id") REFERENCES "integration_credential"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "integration_webhook_event" (
  "id" TEXT NOT NULL,
  "integration_credential_id" TEXT,
  "provider" VARCHAR(80) NOT NULL,
  "provider_event_id" TEXT,
  "event_type" VARCHAR(120) NOT NULL,
  "status" "IntegrationLogStatus" NOT NULL DEFAULT 'STARTED',
  "payload" JSONB,
  "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processed_at" TIMESTAMP(3),
  CONSTRAINT "integration_webhook_event_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "integration_webhook_event_provider_event_id_key" ON "integration_webhook_event"("provider", "provider_event_id");
CREATE INDEX "integration_webhook_event_credential_received_at_idx" ON "integration_webhook_event"("integration_credential_id", "received_at");
CREATE INDEX "integration_webhook_event_status_received_at_idx" ON "integration_webhook_event"("status", "received_at");
ALTER TABLE "integration_webhook_event" ADD CONSTRAINT "integration_webhook_event_integration_credential_id_fkey" FOREIGN KEY ("integration_credential_id") REFERENCES "integration_credential"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "integration_provider" ("id", "code", "name", "updated_at")
VALUES ('provider_sevenrooms', 'SEVENROOMS', 'SevenRooms', CURRENT_TIMESTAMP),
       ('provider_other', 'OTHER', 'Other provider', CURRENT_TIMESTAMP);

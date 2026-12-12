-- CreateEnum
CREATE TYPE "RewardCardStatus" AS ENUM ('ISSUED', 'REDEEMED', 'VOID');

-- CreateTable
CREATE TABLE "guests" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "birth_month" INTEGER,
    "birth_day" INTEGER,
    "anniversary_month" INTEGER,
    "anniversary_day" INTEGER,
    "email_consent" BOOLEAN NOT NULL DEFAULT false,
    "sms_consent" BOOLEAN NOT NULL DEFAULT false,
    "consent_at" TIMESTAMP(3),
    "source" TEXT NOT NULL DEFAULT 'rewards',
    "notes" TEXT,
    "visit_count" INTEGER NOT NULL DEFAULT 0,
    "first_visit_at" TIMESTAMP(3),
    "last_visit_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "guests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_cards" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "gate" INTEGER NOT NULL,
    "offer" TEXT NOT NULL,
    "offer_cost" DECIMAL(10,2),
    "channel" TEXT NOT NULL DEFAULT 'physical',
    "status" "RewardCardStatus" NOT NULL DEFAULT 'ISSUED',
    "guest_id" TEXT,
    "issued_by" TEXT,
    "issued_by_name" TEXT,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "redeemed_at" TIMESTAMP(3),
    "redeemed_by_name" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "reward_cards_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guests_phone_key" ON "guests"("phone");
CREATE INDEX "guests_visit_count_idx" ON "guests"("visit_count");
CREATE INDEX "guests_email_idx" ON "guests"("email");
CREATE INDEX "guests_birth_month_idx" ON "guests"("birth_month");
CREATE INDEX "guests_anniversary_month_idx" ON "guests"("anniversary_month");
CREATE UNIQUE INDEX "reward_cards_code_key" ON "reward_cards"("code");
CREATE INDEX "reward_cards_gate_status_idx" ON "reward_cards"("gate", "status");
CREATE INDEX "reward_cards_guest_id_idx" ON "reward_cards"("guest_id");
CREATE INDEX "reward_cards_issued_at_idx" ON "reward_cards"("issued_at");

-- AddForeignKey
ALTER TABLE "reward_cards" ADD CONSTRAINT "reward_cards_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

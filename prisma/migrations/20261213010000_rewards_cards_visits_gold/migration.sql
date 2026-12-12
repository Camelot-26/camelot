-- Camelot Rewards: a card number for every guest, visits counted once per day, Gold level
ALTER TABLE "guests" ADD COLUMN "card_code" TEXT DEFAULT ('CM'::text || lpad(((floor((random() * (100000000)::double precision)))::bigint)::text, 8, '0'::text));
ALTER TABLE "guests" ADD COLUMN "level" TEXT NOT NULL DEFAULT 'MEMBER';
ALTER TABLE "guests" ADD COLUMN "gold_since" TIMESTAMP(3);

-- Existing guests got a number from the default above; re-roll any duplicates before the unique index.
DO $$
DECLARE dup RECORD;
BEGIN
  LOOP
    SELECT id INTO dup FROM (
      SELECT id, row_number() OVER (PARTITION BY card_code ORDER BY created_at) AS n FROM "guests"
    ) t WHERE n > 1 LIMIT 1;
    EXIT WHEN NOT FOUND;
    UPDATE "guests" SET card_code = 'CM' || lpad((floor(random() * 100000000))::bigint::text, 8, '0') WHERE id = dup.id;
  END LOOP;
END $$;
UPDATE "guests" SET card_code = 'CM' || lpad((floor(random() * 100000000))::bigint::text, 8, '0') WHERE card_code IS NULL;
CREATE UNIQUE INDEX "guests_card_code_key" ON "guests"("card_code");

CREATE TABLE "guest_visits" (
    "id" TEXT NOT NULL,
    "guest_id" TEXT NOT NULL,
    "visit_date" DATE NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT NOT NULL DEFAULT 'check-in',
    "by_name" TEXT,
    CONSTRAINT "guest_visits_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "guest_visits_guest_id_visit_date_key" ON "guest_visits"("guest_id", "visit_date");
CREATE INDEX "guest_visits_visit_date_idx" ON "guest_visits"("visit_date");
ALTER TABLE "guest_visits" ADD CONSTRAINT "guest_visits_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

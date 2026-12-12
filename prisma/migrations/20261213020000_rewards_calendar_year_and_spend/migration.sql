-- Camelot Rewards: calendar-year Gold, bill total per visit, running spend per guest.
ALTER TABLE "guests" ADD COLUMN "gold_until" DATE;
ALTER TABLE "guests" ADD COLUMN "total_spend" DECIMAL(12,2) NOT NULL DEFAULT 0;
ALTER TABLE "guest_visits" ADD COLUMN "spend" DECIMAL(10,2);

-- Existing Gold members keep Gold through the end of the year after the year they earned it.
UPDATE "guests"
SET "gold_until" = make_date(EXTRACT(YEAR FROM (COALESCE("gold_since", now()) AT TIME ZONE 'America/Los_Angeles'))::int + 1, 12, 31)
WHERE "level" = 'GOLD' AND "gold_until" IS NULL;

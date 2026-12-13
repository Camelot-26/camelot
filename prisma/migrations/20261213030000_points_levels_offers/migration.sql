-- Camelot Rewards: Knight / Champion / Pendragon, points, automatic offers.
UPDATE "guests" SET "level" = CASE WHEN "level" = 'GOLD' THEN 'CHAMPION' ELSE 'KNIGHT' END;
ALTER TABLE "guests" ALTER COLUMN "level" SET DEFAULT 'KNIGHT';
ALTER TABLE "guests" ADD COLUMN "pendragon_invite" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "guests" ADD COLUMN "points_balance" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "guests" ADD COLUMN "referred_by_id" TEXT;
ALTER TABLE "guests" ADD COLUMN "referral_credited" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "reward_cards" ALTER COLUMN "gate" SET DEFAULT 0;
ALTER TABLE "reward_cards" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'staff';
ALTER TABLE "reward_cards" ADD COLUMN "min_spend" DECIMAL(10,2);
ALTER TABLE "reward_cards" ADD COLUMN "issue_key" TEXT;
CREATE UNIQUE INDEX "reward_cards_issue_key_key" ON "reward_cards"("issue_key");

CREATE TABLE "guest_points" (
  "id" TEXT NOT NULL,
  "guest_id" TEXT NOT NULL,
  "points" INTEGER NOT NULL,
  "kind" TEXT NOT NULL,
  "note" TEXT,
  "remaining" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMP(3),
  "reminded_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "guest_points_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "guest_points_guest_id_created_at_idx" ON "guest_points"("guest_id", "created_at");
CREATE INDEX "guest_points_expires_at_idx" ON "guest_points"("expires_at");
ALTER TABLE "guest_points" ADD CONSTRAINT "guest_points_guest_id_fkey" FOREIGN KEY ("guest_id") REFERENCES "guests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "offer_rules" (
  "key" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "trigger" TEXT NOT NULL,
  "offer" TEXT NOT NULL,
  "cost" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "valid_days" INTEGER NOT NULL DEFAULT 30,
  "min_spend" DECIMAL(10,2),
  "points" INTEGER,
  "days" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "sort" INTEGER NOT NULL DEFAULT 0,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "offer_rules_pkey" PRIMARY KEY ("key")
);

INSERT INTO "offer_rules" ("key","title","trigger","offer","cost","valid_days","min_spend","points","days","sort") VALUES
('double_points','Double points nights','Every Tuesday and Wednesday','Double points on the bill',0,0,NULL,NULL,'2,3',1),
('referral','Bring a friend','A friend joins with the guest''s link and pays their first bill','250 points for the guest who referred them',3,0,NULL,250,NULL,2),
('points_reward','Points reward','Every 500 points','$20 off a bill of $75 or more',6,90,75,NULL,NULL,3),
('first_visit','First visit','When a guest joins','Dessert on us',4,60,NULL,NULL,NULL,4),
('birthday','Birthday','Birthday month','Champagne for the table',12,0,NULL,NULL,NULL,5),
('anniversary','Anniversary','Anniversary month','Dessert for two',8,0,NULL,NULL,NULL,6),
('miss_you','We miss you','No visit in 45 days (at most every 90 days)','$15 off',5,21,NULL,NULL,NULL,7),
('champion_reached','Became a Champion','5 visits or 1,000 points this year','A bottle on the house',25,30,NULL,NULL,NULL,8),
('champion_surprise','Champion surprise','5 Champions picked at random each month','Chef''s tasting plate',10,30,NULL,NULL,NULL,9),
('pendragon_reached','Became a Pendragon','$5,000 spent this year, or invited','Dinner for two on the house',60,60,NULL,NULL,NULL,10),
('pendragon_quarterly','Pendragon quarterly','First day of each quarter','A bottle on the house',25,0,NULL,NULL,NULL,11)
ON CONFLICT ("key") DO NOTHING;

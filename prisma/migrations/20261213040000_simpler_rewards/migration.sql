-- Simpler Camelot Rewards: Champion is 5 visits a year; fewer automatic offers.
DELETE FROM "offer_rules" WHERE "key" IN ('anniversary', 'champion_surprise', 'pendragon_quarterly');
UPDATE "offer_rules" SET "trigger" = '5 visits this year' WHERE "key" = 'champion_reached';
UPDATE "offer_rules" SET "sort" = 1 WHERE "key" = 'points_reward';
UPDATE "offer_rules" SET "sort" = 2 WHERE "key" = 'first_visit';
UPDATE "offer_rules" SET "sort" = 3 WHERE "key" = 'birthday';
UPDATE "offer_rules" SET "sort" = 4 WHERE "key" = 'miss_you';
UPDATE "offer_rules" SET "sort" = 5 WHERE "key" = 'champion_reached';
UPDATE "offer_rules" SET "sort" = 6 WHERE "key" = 'pendragon_reached';
UPDATE "offer_rules" SET "sort" = 7 WHERE "key" = 'double_points';
UPDATE "offer_rules" SET "sort" = 8 WHERE "key" = 'referral';

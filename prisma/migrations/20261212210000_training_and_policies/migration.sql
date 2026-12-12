CREATE TABLE "staff_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "staff_role" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "staff_profiles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "staff_profiles_user_id_key" ON "staff_profiles"("user_id");

CREATE TABLE "sops" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Procedure',
    "roles" TEXT[],
    "summary" TEXT,
    "steps" TEXT[],
    "video_url" TEXT,
    "is_policy" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "updated_by_name" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "sops_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "sop_acknowledgements" (
    "id" TEXT NOT NULL,
    "sop_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_name" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "signed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sop_acknowledgements_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "sop_acknowledgements_sop_id_user_id_version_key" ON "sop_acknowledgements"("sop_id", "user_id", "version");
CREATE INDEX "sop_acknowledgements_user_id_idx" ON "sop_acknowledgements"("user_id");
ALTER TABLE "sop_acknowledgements" ADD CONSTRAINT "sop_acknowledgements_sop_id_fkey" FOREIGN KEY ("sop_id") REFERENCES "sops"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Starter procedures and policies (editable in Admin → Training)
INSERT INTO "sops" ("id", "title", "category", "roles", "summary", "steps", "is_policy", "updated_at") VALUES
('sop-first-visit', 'Greeting first-time guests', 'Guest experience', ARRAY['Manager','Host'],
 'Every first-time guest is greeted by a manager and leaves with a reason to come back.',
 ARRAY['Host asks every party at check-in: "Is this your first time at Camelot?"',
       'First-time parties get the gold crest coaster. Host marks them as first visit.',
       'Manager visits every first-time table during the meal and introduces themself by name.',
       'At the end of the meal the manager hands over a 1st visit gift card, writes the offer and signs it.',
       'Manager logs the card in Rewards (card code, guest phone if given) before the end of the shift.'],
 false, CURRENT_TIMESTAMP),
('sop-gift-cards', 'Logging and redeeming gift cards', 'Guest experience', ARRAY['Manager','Host'],
 'Every gift is logged when given and redeemed in the system when used. Nothing is given off the record.',
 ARRAY['Use only pre-printed Camelot gift cards. Each has a unique code.',
       'Write the offer exactly as agreed for that visit (1st, 2nd or 3rd visit gift).',
       'Log the card in Admin → Rewards before the end of the shift.',
       'When a guest returns with a card or code, redeem it in Rewards before applying the gift.',
       'If the system says expired or already used, a manager decides; any courtesy is logged as a comp.'],
 false, CURRENT_TIMESTAMP),
('sop-receiving', 'Receiving deliveries', 'Food safety', ARRAY['Kitchen','Manager'],
 'Every delivery is checked, recorded and either accepted or rejected before it is put away.',
 ARRAY['Check the invoice against the order: items, quantities, prices.',
       'Probe cold items: 41°F or below. Frozen items: frozen solid, no thaw signs.',
       'Check packaging, use-by dates and lot numbers.',
       'Record the delivery in Food safety → Receiving with a photo of the probe reading.',
       'Reject anything out of temperature or damaged and note it on the invoice before the driver leaves.',
       'Label with the received date and store oldest first.'],
 false, CURRENT_TIMESTAMP),
('sop-temps', 'Temperature checks', 'Food safety', ARRAY['Kitchen','Manager'],
 'Cold food stays at 41°F or below, hot-held food at 135°F or above, checked and recorded twice a day.',
 ARRAY['Record every cooler and freezer at opening and at closing.',
       'Record hot-holding items at service start and every 2 hours.',
       'Any reading out of range: take the corrective action and record it at the same time.',
       'Tell the manager on duty immediately if equipment is failing.'],
 false, CURRENT_TIMESTAMP),
('policy-tasks', 'Task Accountability Policy', 'Policy', ARRAY['GM','Manager','Host','Events','Kitchen','Bar'],
 'Assigned tasks are completed on time and recorded in the system. Missed tasks follow one ladder for everyone.',
 ARRAY['Every assigned task has an owner and a due time in the system.',
       'A task is complete only when it is marked done in the system, with proof where required.',
       'If a task cannot be done on time, tell your manager before the due time.',
       'Missed tasks or deadlines: 1st time written warning; 2nd time one-day unpaid suspension; 3rd time three-day unpaid suspension; 4th time termination.',
       'Late arrival: time not worked is not paid.'],
 true, CURRENT_TIMESTAMP),
('policy-comps', 'Comps and guest recovery', 'Policy', ARRAY['GM','Manager','Bar'],
 'Anything given free is logged with a reason and the manager who approved it.',
 ARRAY['Only managers approve comps.',
       'Every comp is logged: item, amount, reason, guest, manager.',
       'If a guest is unhappy: listen, fix it, then log it as guest recovery.',
       'Staff do not comp friends or family.'],
 true, CURRENT_TIMESTAMP);

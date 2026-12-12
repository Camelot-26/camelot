-- Two-step sign-in (authenticator app)
ALTER TABLE "user" ADD COLUMN "twoFactorEnabled" BOOLEAN DEFAULT false;
CREATE TABLE "two_factor" (
    "id" TEXT NOT NULL,
    "secret" TEXT NOT NULL,
    "backupCodes" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "verified" BOOLEAN DEFAULT true,
    "failedVerificationCount" INTEGER DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    CONSTRAINT "two_factor_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "two_factor_secret_idx" ON "two_factor"("secret");
CREATE INDEX "two_factor_userId_idx" ON "two_factor"("userId");
ALTER TABLE "two_factor" ADD CONSTRAINT "two_factor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Guest list exports are recorded
CREATE TABLE "guest_export_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "user_name" TEXT NOT NULL,
    "row_count" INTEGER NOT NULL,
    "filter" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "guest_export_logs_pkey" PRIMARY KEY ("id")
);

-- Preset roles in Roles & permissions. Existing roles with the same name are left untouched.
INSERT INTO "admin_role" ("id","name","description","permissions","createdAt","updatedAt") VALUES ('role-gm','GM','General manager: runs the venue. Everything except owner accounts and roles.',ARRAY['dashboard.view','scorecard.view','bookings.manage','enquiries.manage','events.manage','users.manage','restaurant.manage','website.manage','marketing.manage','guests.manage','guestExport.view','rewards.manage','feedback.manage','tasks.manage','foodSafety.manage','comps.manage','training.manage','settings.manage'],CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "admin_role" ("id","name","description","permissions","createdAt","updatedAt") VALUES ('role-manager','Manager','Shift manager: tonight, bookings, gifts, comps, food safety, tasks and feedback.',ARRAY['dashboard.view','bookings.manage','enquiries.manage','events.view','marketing.view','guests.manage','rewards.manage','feedback.manage','tasks.manage','foodSafety.manage','comps.manage'],CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "admin_role" ("id","name","description","permissions","createdAt","updatedAt") VALUES ('role-host','Host','Host stand: bookings, redeeming gift cards and guest lookup (last 4 digits of mobile).',ARRAY['dashboard.view','bookings.manage','guests.view','rewards.view','tasks.view'],CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "admin_role" ("id","name","description","permissions","createdAt","updatedAt") VALUES ('role-server-bar','Server / Bar','Servers and bartenders: own tasks, training and temperature logs.',ARRAY['dashboard.view','tasks.view','foodSafety.manage'],CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "admin_role" ("id","name","description","permissions","createdAt","updatedAt") VALUES ('role-kitchen','Kitchen','Kitchen: own tasks, training, deliveries and temperatures.',ARRAY['dashboard.view','tasks.view','foodSafety.manage'],CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "admin_role" ("id","name","description","permissions","createdAt","updatedAt") VALUES ('role-events','Events','Events coordinator: enquiries, events, shows and seat requests.',ARRAY['dashboard.view','bookings.manage','enquiries.manage','events.manage','tasks.view'],CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT ("name") DO NOTHING;
INSERT INTO "admin_role" ("id","name","description","permissions","createdAt","updatedAt") VALUES ('role-marketing','Marketing','Marketing: announcements, opening list, menus and pages. No phone numbers, no export.',ARRAY['dashboard.view','marketing.manage','feedback.view','guests.view','restaurant.manage','website.manage','tasks.view'],CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT ("name") DO NOTHING;

ALTER TABLE "venue_information" ADD COLUMN "review_url" TEXT;

CREATE TABLE "guest_feedback" (
    "id" TEXT NOT NULL,
    "guest_id" TEXT,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "source" TEXT NOT NULL DEFAULT 'website',
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "handled_by_name" TEXT,
    "handled_note" TEXT,
    "handled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "guest_feedback_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "guest_feedback_created_at_idx" ON "guest_feedback"("created_at");
CREATE INDEX "guest_feedback_rating_status_idx" ON "guest_feedback"("rating", "status");

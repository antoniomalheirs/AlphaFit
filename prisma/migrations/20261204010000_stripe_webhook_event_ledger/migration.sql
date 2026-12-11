CREATE TABLE "StripeWebhookEvent" (
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),

    CONSTRAINT "StripeWebhookEvent_pkey" PRIMARY KEY ("eventId")
);

CREATE INDEX "StripeWebhookEvent_processedAt_receivedAt_idx"
ON "StripeWebhookEvent"("processedAt", "receivedAt");

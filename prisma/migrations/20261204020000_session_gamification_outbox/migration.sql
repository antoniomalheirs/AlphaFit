CREATE TABLE "SessionGamificationReward" (
    "id" TEXT NOT NULL,
    "sessionId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SessionGamificationReward_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SessionGamificationReward_sessionId_key"
ON "SessionGamificationReward"("sessionId");
CREATE INDEX "SessionGamificationReward_processedAt_createdAt_idx"
ON "SessionGamificationReward"("processedAt", "createdAt");
CREATE INDEX "SessionGamificationReward_userId_createdAt_idx"
ON "SessionGamificationReward"("userId", "createdAt");

ALTER TABLE "SessionGamificationReward"
ADD CONSTRAINT "SessionGamificationReward_sessionId_fkey"
FOREIGN KEY ("sessionId") REFERENCES "TrainingSession"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SessionGamificationReward"
ADD CONSTRAINT "SessionGamificationReward_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

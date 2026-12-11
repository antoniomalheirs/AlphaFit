-- Remove indexes already covered by unique or composite indexes.
DROP INDEX IF EXISTS "UserSession_sessionToken_idx";
DROP INDEX IF EXISTS "TrainingSession_clientTaskId_idx";
DROP INDEX IF EXISTS "TrainingSession_clientTaskId_scheduledAt_idx";
DROP INDEX IF EXISTS "Badge_userId_idx";

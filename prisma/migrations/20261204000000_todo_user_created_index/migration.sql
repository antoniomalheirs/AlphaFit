-- Supports per-user todo lists ordered by creation time and stable ID.
CREATE INDEX "Todo_userId_createdAt_id_idx"
ON "Todo"("userId", "createdAt", "id");

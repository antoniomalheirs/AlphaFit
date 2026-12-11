-- The Todo(userId) index is superseded by Todo(userId, createdAt, id).
DROP INDEX IF EXISTS "Todo_userId_idx";

// src/features/todos/server/todoService.ts
import { prisma } from "@/lib/prisma";

/**
 * Lista todos do usuário (cliente) logado.
 */
export async function listTodosForUser(userId: string, options: { limit?: number; cursor?: number } = {}) {
  const limit = Math.min(Math.max(options.limit ?? 100, 1), 100);
  const rows = await prisma.todo.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
  });
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  return { items, nextCursor: hasMore ? items.at(-1)?.id ?? null : null };
}

/**
 * Cria um TODO para o usuário (cliente) logado.
 */
export async function createTodoForUser(userId: string, title: string) {
  const created = await prisma.todo.create({
    data: { title, userId, done: false },
  });

  return created;
}

import { apiGet, apiPost, apiDelete, apiPatch } from "@/lib/apiClient";

export type Todo = {
  id: number;
  title: string;
  done: boolean;
};

import { isOfflineStorageAvailable, getOfflineTodos } from "@/lib/offlineStore";

export async function listTodos(): Promise<Todo[]> {
  try {
    const items: Todo[] = [];
    let cursor: string | null = null;
    do {
      const params = new URLSearchParams({ limit: "100" });
      if (cursor) params.set("cursor", cursor);
      const page = await apiGet<{ items: Todo[]; nextCursor: string | null }>(`/api/todos?${params}`);
      items.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return items;
  } catch (error) {
    if (isOfflineStorageAvailable()) {
      const offline = await getOfflineTodos();
      return offline.map(t => ({
        id: t.id,
        title: t.title,
        done: t.done
      }));
    }
    throw error;
  }
}

export async function createTodo(title: string): Promise<Todo> {
  return apiPost<Todo>("/api/todos", { title });
}

export async function toggleTodo(todo: Todo): Promise<Todo> {
  return apiPatch<Todo>(`/api/todos/${todo.id}`, { done: !todo.done });
}

export async function deleteTodo(id: number): Promise<void> {
  await apiDelete<void>(`/api/todos/${id}`);
}

import useSWR from "swr";
import {
  listTodos,
  createTodo,
  toggleTodo,
  deleteTodo,
  type Todo,
} from "@/features/todos/api";

type UseTodosResult = {
  todos: Todo[];
  hasData: boolean;
  loading: boolean;
  error: unknown;
  add: (title: string) => Promise<void>;
  toggle: (todo: Todo) => Promise<void>;
  remove: (id: number) => Promise<void>;
  refresh: () => Promise<Todo[] | undefined>;
};

export function useTodos(): UseTodosResult {
  const { data, error, isLoading, mutate } = useSWR<Todo[]>("todos", listTodos);

  async function add(title: string) {
    const trimmed = title.trim();
    if (!trimmed) return;

    await createTodo(trimmed);
    await mutate();
  }

  async function toggle(todo: Todo) {
    await toggleTodo(todo);
    await mutate();
  }

  async function remove(id: number) {
    await deleteTodo(id);
    await mutate();
  }

  return {
    todos: data ?? [],
    hasData: data !== undefined,
    loading: isLoading,
    error,
    add,
    toggle,
    remove,
    refresh: () => mutate(),
  };
}

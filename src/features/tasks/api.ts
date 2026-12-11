import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/apiClient";
import type { TrainingType } from "@/lib/trainingTypes";
import type { DayKey, ClientTask } from "@/features/tasks/types";
import { mapWithConcurrency, MAX_OFFLINE_SYNC_RECORDS } from "@/lib/mapWithConcurrency";

export type ListClientTasksResponse = {
  items: ClientTask[];
};

/**
 * Lista tarefas de um cliente específico.
 */
export async function listClientTasks(clientId: number): Promise<ClientTask[]> {
  if (!clientId) return [];
  const items: ClientTask[] = [];
  let cursor: string | null = null;
  do {
    const url = new URL("/api/client-tasks", window.location.origin);
    url.searchParams.set("clientId", String(clientId));
    url.searchParams.set("limit", "100");
    if (cursor) url.searchParams.set("cursor", cursor);
    const data = await apiGet<ClientTask[] | (ListClientTasksResponse & { nextCursor?: string | null })>(url.toString());
    if (Array.isArray(data)) return items.concat(data as ClientTask[]);
    items.push(...(Array.isArray(data?.items) ? data.items : []));
    cursor = data?.nextCursor ?? null;
  } while (cursor);
  return items;
}

/** Lista as tarefas de vários clientes em uma única chamada em lote. */
export async function listClientTasksForClients(clientIds: number[]): Promise<ClientTask[]> {
  const uniqueIds = [...new Set(clientIds)];
  const batches: number[][] = [];
  for (let index = 0; index < uniqueIds.length; index += 100) {
    batches.push(uniqueIds.slice(index, index + 100));
  }

  let totalCount = 0;
  return (await mapWithConcurrency(batches, 3, async ids => {
    const items: ClientTask[] = [];
    for (let skip = 0; ; skip += 100) {
      const params = new URLSearchParams({ clientIds: ids.join(","), limit: "100", skip: String(skip) });
      const data = await apiGet<ClientTask[] | ListClientTasksResponse>(`/api/client-tasks/bulk?${params.toString()}`);
      const page = Array.isArray(data) ? data : data?.items ?? [];
      totalCount += page.length;
      if (totalCount > MAX_OFFLINE_SYNC_RECORDS) {
        throw new Error(`Offline task sync exceeds ${MAX_OFFLINE_SYNC_RECORDS} records`);
      }
      items.push(...page);
      if (page.length < 100) break;
    }
    return items;
  })).flat();
}

/**
 * Payload para criar uma tarefa.
 */
export type CreateClientTaskPayload = {
  clientId: number;
  title: string;
  description?: string | null;
  trainingType?: TrainingType | null;
  daysOfWeek: DayKey[];
};

/**
 * Cria uma nova tarefa.
 */
export async function createClientTask(
  payload: CreateClientTaskPayload,
): Promise<ClientTask> {
  // FIX: O backend (Zod schema) espera receber "clientId" DENTRO do corpo do JSON.
  // Antes estávamos removendo e passando na URL, o que causava erro de validação.
  return apiPost<ClientTask>("/api/client-tasks", payload);
}

/**
 * Payload para atualizar uma tarefa.
 */
export type UpdateClientTaskPayload = {
  title?: string;
  description?: string | null;
  trainingType?: TrainingType | null;
  daysOfWeek?: DayKey[];
};

/**
 * Atualiza uma tarefa existente.
 */
export async function updateClientTask(
  id: number,
  payload: UpdateClientTaskPayload,
): Promise<ClientTask> {
  return apiPut<ClientTask>(`/api/client-tasks/${id}`, payload);
}

/**
 * Exclui uma tarefa.
 */
export async function deleteClientTask(id: number): Promise<void> {
  await apiDelete(`/api/client-tasks/${id}`);
}

/**
 * Atualiza o status de conclusão de um dia específico da tarefa.
 */
export async function updateClientTaskDayDone(options: {
  id: number;
  day: DayKey;
  doneForDay: boolean;
}): Promise<ClientTask> {
  const { id, day, doneForDay } = options;
  return apiPut<ClientTask>(`/api/client-tasks/${id}/day-done`, {
    day,
    doneForDay,
  });
}

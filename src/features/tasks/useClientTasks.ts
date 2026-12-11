import { listClientTasks } from "@/features/tasks/api";
import type { ClientTask } from "@/features/tasks/types";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";
import { getOfflineTasks, type OfflineTask } from "@/lib/offlineStore";

const EMPTY_CLIENT_TASKS: ClientTask[] = [];

type UseClientTasksResult = {
  tasks: ClientTask[];
  hasData: boolean;
  loading: boolean;
  error: unknown;
  isOffline: boolean;
  isStale: boolean;
  refresh: () => Promise<ClientTask[] | undefined>;
};

export function useClientTasks(clientId: number | null): UseClientTasksResult {
  const shouldFetch = !!clientId;

  // Transformar OfflineTask para ClientTask (formato simplificado para offline)
  const transformOfflineToTask = (offlineTasks: OfflineTask[]): ClientTask[] => {
    // Filtra apenas tasks do cliente específico
    const filtered = clientId
      ? offlineTasks.filter(t => t.clientId === clientId)
      : offlineTasks;

    return filtered.map(ot => ({
      id: ot.id,
      title: ot.title,
      description: ot.description,
      trainingType: ot.trainingType as ClientTask['trainingType'],
      clientId: ot.clientId,
      done: ot.completed, // Map completed -> done
      daysOfWeek: (ot.daysOfWeek ?? []) as ClientTask['daysOfWeek'], // Adiciona dias da semana do cache offline
      dailyDone: ot.dailyDone ?? {}, // Adiciona status diário do cache offline
      createdAt: new Date(ot.syncedAt).toISOString(),
    }));
  };

  const { data, hasData, loading, error, isOffline, isStale, refresh } = useOfflineAwareData<ClientTask[], OfflineTask[]>({
    key: shouldFetch ? ["client-tasks", clientId] : ["client-tasks-disabled"],
    fetcher: () => shouldFetch ? listClientTasks(clientId!) : Promise.resolve([]),
    offlineFetcher: getOfflineTasks,
    defaultValue: EMPTY_CLIENT_TASKS,
    transformOffline: transformOfflineToTask,
  });

  return {
    tasks: data,
    hasData,
    loading,
    error,
    isOffline,
    isStale,
    refresh,
  };
}


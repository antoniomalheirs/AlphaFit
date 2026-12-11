import { useCallback } from "react";
import {
  listTaskExercises,
  type TaskExercise,
} from "@/features/tasks/exercisesApi";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";
import { getOfflineTaskExercises, type OfflineTaskExercise } from "@/lib/offlineStore";

type UseTaskExercisesResult = {
  exercises: TaskExercise[] | null;
  hasData: boolean;
  loading: boolean;
  error: unknown;
  isOffline: boolean;
  isStale: boolean;
  refresh: () => Promise<TaskExercise[] | undefined>;
};
const EMPTY_LIST: TaskExercise[] = [];

export function useTaskExercises(taskId: number | null): UseTaskExercisesResult {
  const shouldFetch = !!taskId;

  // Transform offline exercise to TaskExercise format
  const transformOfflineToExercise = useCallback((offline: OfflineTaskExercise[]): TaskExercise[] => {
    return offline.map(e => ({
      id: e.id,
      clientTaskId: e.clientTaskId,
      exerciseTemplateId: e.exerciseTemplateId,
      customName: e.customName,
      customDescription: e.customDescription,
      sets: e.sets,
      repsMin: e.repsMin,
      repsMax: e.repsMax,
      restSeconds: e.restSeconds,
      tempo: e.tempo,
      loadSuggestion: e.loadSuggestion,
      order: e.order,
      exerciseType: e.exerciseType,
      exerciseTypeConfig: e.exerciseTypeConfig,
      supersetGroupId: e.supersetGroupId,
      supersetOrder: e.supersetOrder,
      setsProgress: e.setsProgress,
      template: null, // Not available offline
    } as TaskExercise));
  }, []);

  const { data, hasData, loading, error, isOffline, isStale, refresh } = useOfflineAwareData<TaskExercise[], OfflineTaskExercise[]>({
    key: shouldFetch ? ["task-exercises", taskId] : ["task-exercises-disabled"],
    fetcher: () => shouldFetch ? listTaskExercises(taskId!) : Promise.resolve([]),
    offlineFetcher: () => getOfflineTaskExercises(taskId ?? undefined),
    defaultValue: EMPTY_LIST,
    transformOffline: transformOfflineToExercise,
  });

  return {
    exercises: data,
    hasData,
    loading,
    error,
    isOffline,
    isStale,
    refresh,
  };
}

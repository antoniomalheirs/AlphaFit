import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/apiClient";
import { mapWithConcurrency, MAX_OFFLINE_SYNC_RECORDS } from "@/lib/mapWithConcurrency";

export type TaskExerciseTemplate = {
  id: number;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  videoUrl?: string | null;
  primaryMuscle?: string | null;
  exerciseType?: "NORMAL" | "DROP_SET" | "SUPERSET" | "PYRAMID" | null;
  exerciseTypeConfig?: Record<string, unknown> | null;
};

export type TaskExercise = {
  id: number;
  clientTaskId: number;
  exerciseTemplateId?: number | null;
  customName: string;
  customDescription?: string | null;
  sets: number;
  repsMin: number;
  repsMax: number;
  restSeconds?: number | null;
  tempo?: string | null;
  loadSuggestion?: string | null;
  order: number;
  template?: TaskExerciseTemplate | null;
  setsProgress?: Record<string, boolean[]> | null;
  // Novos campos para tipos de exercício
  exerciseType?: "NORMAL" | "DROP_SET" | "SUPERSET" | "PYRAMID" | null;
  exerciseTypeConfig?: Record<string, unknown> | null;
  supersetGroupId?: string | null;
  supersetOrder?: number | null;
};

import { isOfflineStorageAvailable, getOfflineTaskExercises } from "@/lib/offlineStore";

export async function listTaskExercises(taskId: number): Promise<TaskExercise[]> {
  try {
    const items: TaskExercise[] = [];
    for (let skip = 0; ; skip += 100) {
      const params = new URLSearchParams({ limit: "100", skip: String(skip) });
      const page = await apiGet<TaskExercise[]>(
        `/api/client-tasks/${taskId}/exercises?${params.toString()}`
      );
      items.push(...page);
      if (page.length < 100) break;
    }
    return items;
  } catch (error) {
    if (isOfflineStorageAvailable()) {
      const offline = await getOfflineTaskExercises(taskId);
      // Map OfflineTaskExercise -> TaskExercise
      return offline.map(oe => ({
        id: oe.id,
        clientTaskId: oe.clientTaskId,
        exerciseTemplateId: oe.exerciseTemplateId,
        customName: oe.customName || 'Exercício sem nome', // Fallback visual
        customDescription: oe.customDescription,
        sets: oe.sets,
        repsMin: oe.repsMin,
        repsMax: oe.repsMax,
        restSeconds: oe.restSeconds,
        tempo: oe.tempo,
        loadSuggestion: oe.loadSuggestion,
        order: oe.order,
        template: null, // Template data not available offline yet
        setsProgress: oe.setsProgress,
        exerciseType: oe.exerciseType as TaskExercise['exerciseType'],
        exerciseTypeConfig: oe.exerciseTypeConfig,
        supersetGroupId: oe.supersetGroupId,
        supersetOrder: oe.supersetOrder,
      }));
    }
    throw error;
  }
}

/** Fetches exercises for multiple tasks in a small number of requests. */
export async function listTaskExercisesForTasks(taskIds: number[]): Promise<TaskExercise[]> {
  const uniqueIds = [...new Set(taskIds)];
  const batches: number[][] = [];
  for (let index = 0; index < uniqueIds.length; index += 100) {
    batches.push(uniqueIds.slice(index, index + 100));
  }

  let totalCount = 0;
  return (await mapWithConcurrency(batches, 3, async ids => {
    const items: TaskExercise[] = [];
    for (let skip = 0; ; skip += 100) {
      const params = new URLSearchParams({ taskIds: ids.join(","), limit: "100", skip: String(skip) });
      const page = await apiGet<TaskExercise[]>(`/api/client-task-exercises/bulk?${params.toString()}`);
      totalCount += page.length;
      if (totalCount > MAX_OFFLINE_SYNC_RECORDS) {
        throw new Error(`Offline exercise sync exceeds ${MAX_OFFLINE_SYNC_RECORDS} records`);
      }
      items.push(...page);
      if (page.length < 100) break;
    }
    return items;
  })).flat();
}

export async function listExerciseTemplates() {
  return apiGet<TaskExerciseTemplate[]>(`/api/exercise-templates?compact=true`);
}

export async function updateTaskExercise(options: {
  taskId: number;
  exerciseId: number;
  body: Record<string, unknown>;
}): Promise<TaskExercise> {
  const { taskId, exerciseId, body } = options;
  return apiPut<TaskExercise>(
    `/api/client-tasks/${taskId}/exercises/${exerciseId}`,
    body
  );
}

export async function createTaskExercise(options: {
  taskId: number;
  body: Record<string, unknown>;
}): Promise<TaskExercise> {
  const { taskId, body } = options;
  return apiPost<TaskExercise>(`/api/client-tasks/${taskId}/exercises`, body);
}

export async function deleteTaskExercise(options: {
  taskId: number;
  exerciseId: number;
}): Promise<void> {
  const { taskId, exerciseId } = options;
  await apiDelete(`/api/client-tasks/${taskId}/exercises/${exerciseId}`);
}

export type TaskExerciseSetsProgressResponse = {
  id: number;
  setsProgress?: Record<string, boolean[]>;
};

export async function updateTaskExerciseSetsProgress(options: {
  exerciseId: number;
  body: Record<string, unknown>;
}): Promise<TaskExerciseSetsProgressResponse> {
  const { exerciseId, body } = options;
  return apiPut<TaskExerciseSetsProgressResponse>(
    `/api/client-task-exercises/${exerciseId}/sets-progress`,
    body
  );
}

import { listExerciseTemplates } from "@/features/exercises/api";
import type { ListExerciseTemplatesParams, ExerciseTemplate } from "@/features/exercises/api";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";
import { getOfflineExercises, type OfflineExercise } from "@/lib/offlineStore";

type UseExercisesParams = ListExerciseTemplatesParams;

type UseExercisesResult = {
  exercises: ExerciseTemplate[];
  loading: boolean;
  error: unknown;
  isOffline: boolean;
  isStale: boolean;
  refresh: () => Promise<ExerciseTemplate[] | undefined>;
};

export function useExercises(params: UseExercisesParams = {}): UseExercisesResult {
  const key = ["exercise-templates", params.q ?? ""] as const;

  // Transformar OfflineExercise para ExerciseTemplate (formato simplificado para offline)
  // Nota: Offline armazena muscleGroup como string, mapeamos para primaryMuscle
  const transformOfflineToExercise = (offlineExercises: OfflineExercise[]): ExerciseTemplate[] => {
    return offlineExercises.map(oe => ({
      id: oe.id,
      name: oe.name,
      primaryMuscle: oe.muscleGroup as ExerciseTemplate['primaryMuscle'], // muscleGroup -> primaryMuscle
      exerciseType: oe.exerciseType,
      description: oe.notes, // notes -> description
      isPublic: false, // Dados offline são sempre do usuário atual
      ownerId: oe.ownerId,
      createdAt: new Date(oe.syncedAt).toISOString(),
      updatedAt: new Date(oe.syncedAt).toISOString(),
    }));
  };

  const { data, loading, error, isOffline, isStale, refresh } = useOfflineAwareData<ExerciseTemplate[], OfflineExercise[]>({
    key,
    fetcher: () => listExerciseTemplates(params),
    offlineFetcher: getOfflineExercises,
    defaultValue: [],
    transformOffline: transformOfflineToExercise,
  });

  // Aplica filtro de busca client-side
  let filteredExercises = data;

  if (params.q) {
    const q = params.q.toLowerCase();
    filteredExercises = filteredExercises.filter(e =>
      e.name.toLowerCase().includes(q) ||
      e.primaryMuscle?.toLowerCase().includes(q) ||
      e.exerciseType?.toLowerCase().includes(q)
    );
  }

  return {
    exercises: filteredExercises,
    loading,
    error,
    isOffline,
    isStale,
    refresh,
  };
}


import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/apiClient";
import type { MuscleGroup } from "@/lib/muscleTypes";

export type ExerciseTemplate = {
  id: number;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles?: MuscleGroup[] | null;
  description?: string | null;
  videoUrl?: string | null;
  imageUrl?: string | null;
  tips?: string | null;
  isPublic: boolean;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  // Novos campos
  exerciseType?: string; // ou ExerciseType
  exerciseTypeConfig?: Record<string, unknown> | null;
};

// Parâmetros de listagem
export type ListExerciseTemplatesParams = {
  q?: string;
  limit?: number;
  skip?: number;
};

// Tipo de resposta da API (padronizado)
import type { SingleResponse, ListResponse } from "@/types/api";

export async function listExerciseTemplates(
  params?: ListExerciseTemplatesParams
): Promise<ExerciseTemplate[]> {
  // Monta a query string se houver busca
  const search = new URLSearchParams();
  if (params?.q) {
    search.set("q", params.q);
  }
  if (params?.limit) search.set("limit", String(params.limit));
  if (params?.skip) search.set("skip", String(params.skip));
  const qs = search.toString();
  const endpoint = `/api/exercise-templates${qs ? `?${qs}` : ""}`;

  const data = await apiGet<ListResponse<ExerciseTemplate>>(endpoint);

  // Suporta tanto formato { items: [] } quanto array direto []
  if (data && typeof data === "object" && "items" in data && Array.isArray(data.items)) {
    return data.items;
  }
  return Array.isArray(data) ? data : [];
}

// FIX: Atualizado para aceitar null nos campos opcionais (para limpeza)
export type CreateExerciseTemplatePayload = {
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles?: MuscleGroup[] | null;
  description?: string | null;
  videoUrl?: string | null;
  imageUrl?: string | null;
  tips?: string | null;
  isPublic?: boolean;
  exerciseType?: string;
  exerciseTypeConfig?: Record<string, unknown> | null;
};

export async function createExerciseTemplate(
  payload: CreateExerciseTemplatePayload
): Promise<ExerciseTemplate> {
  const res = await apiPost<SingleResponse<ExerciseTemplate>>("/api/exercise-templates", payload);
  // Desembrulha { item: ... } se necessário
  return res && typeof res === "object" && "item" in res ? (res as { item: ExerciseTemplate }).item : (res as ExerciseTemplate);
}

export type UpdateExerciseTemplatePayload = Partial<CreateExerciseTemplatePayload>;

export async function updateExerciseTemplate(
  id: number,
  payload: UpdateExerciseTemplatePayload
): Promise<ExerciseTemplate> {
  const res = await apiPut<SingleResponse<ExerciseTemplate>>(`/api/exercise-templates/${id}`, payload);
  return res && typeof res === "object" && "item" in res ? (res as { item: ExerciseTemplate }).item : (res as ExerciseTemplate);
}

export async function deleteExerciseTemplate(id: number): Promise<void> {
  await apiDelete(`/api/exercise-templates/${id}`);
}

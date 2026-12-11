import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/apiClient";
import { OFFLINE_ASSESSMENT_HISTORY_PER_CLIENT } from "./constants";

export type ClientAssessment = {
  id: number;
  clientId: number;
  providerId: string;
  assessmentDate: string;
  weightKg?: number | null;
  heightCm?: number | null;
  bodyFatPct?: number | null;
  bmi?: number | null;
  notes?: string | null;
  chestCm?: number | null;
  waistCm?: number | null;
  hipCm?: number | null;
  thighCm?: number | null;
  armCm?: number | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateAssessmentPayload = {
  assessmentDate?: string;
  weightKg?: number;
  heightCm?: number;
  bodyFatPct?: number;
  bmi?: number;
  notes?: string;
  chestCm?: number;
  waistCm?: number;
  hipCm?: number;
  thighCm?: number;
  armCm?: number;
};

export type UpdateAssessmentPayload = Partial<CreateAssessmentPayload>;

// Tipo de resposta
type SingleResponse<T> = { item: T } | T;

const MAX_BULK_ASSESSMENT_CLIENTS = 100;

export async function listClientAssessments(clientId: number): Promise<ClientAssessment[]> {
  const items: ClientAssessment[] = [];
  for (let skip = 0; ; skip += 100) {
    const page = await apiGet<ClientAssessment[]>(`/api/clients/${clientId}/assessments?limit=100&skip=${skip}`);
    items.push(...page);
    if (page.length < 100) return items;
    if (skip >= 1_000_000) throw new Error("Assessment history exceeds the maximum supported page depth");
  }
}

export async function listMyAssessments(maxItems?: number): Promise<ClientAssessment[]> {
  if (maxItems !== undefined) {
    const limit = Number.isSafeInteger(maxItems) && maxItems > 0
      ? Math.min(maxItems, 100)
      : OFFLINE_ASSESSMENT_HISTORY_PER_CLIENT;
    return apiGet<ClientAssessment[]>(`/api/my-assessments?limit=${limit}&skip=0`);
  }

  const items: ClientAssessment[] = [];
  for (let skip = 0; ; skip += 100) {
    const page = await apiGet<ClientAssessment[]>(`/api/my-assessments?limit=100&skip=${skip}`);
    items.push(...page);
    if (page.length < 100) return items;
    if (skip >= 1_000_000) throw new Error("Assessment history exceeds the maximum supported page depth");
  }
}

/** Busca uma janela offline recente, limitada por cliente, em até 100 IDs por chamada. */
export async function listClientAssessmentsForClients(clientIds: number[]): Promise<ClientAssessment[]> {
  const uniqueIds = [...new Set(clientIds)];
  if (uniqueIds.length > MAX_BULK_ASSESSMENT_CLIENTS) {
    throw new Error(`Assessment batch exceeds ${MAX_BULK_ASSESSMENT_CLIENTS} clients`);
  }
  if (uniqueIds.length === 0) return [];

  const params = new URLSearchParams({
    clientIds: uniqueIds.join(","),
    perClientLimit: String(OFFLINE_ASSESSMENT_HISTORY_PER_CLIENT),
  });
  const items = await apiGet<ClientAssessment[]>(`/api/client-assessments/bulk?${params.toString()}`);
  return items.sort((a, b) =>
    new Date(b.assessmentDate).getTime() - new Date(a.assessmentDate).getTime() || b.id - a.id
  );
}

export async function createClientAssessment(
  clientId: number,
  payload: CreateAssessmentPayload
): Promise<ClientAssessment> {
  const res = await apiPost<SingleResponse<ClientAssessment>>(
    `/api/clients/${clientId}/assessments`,
    payload
  );
  return "item" in res ? res.item : res;
}

export async function updateClientAssessment(
  clientId: number,
  assessmentId: number,
  payload: UpdateAssessmentPayload
): Promise<ClientAssessment> {
  const res = await apiPut<SingleResponse<ClientAssessment>>(
    `/api/clients/${clientId}/assessments/${assessmentId}`,
    payload
  );
  return "item" in res ? res.item : res;
}

export async function deleteClientAssessment(
  clientId: number,
  assessmentId: number
): Promise<void> {
  await apiDelete(`/api/clients/${clientId}/assessments/${assessmentId}`);
}

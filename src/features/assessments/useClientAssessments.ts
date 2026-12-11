"use client";

import { useOfflineAwareData } from '@/hooks/useOfflineAwareData';
import { getOfflineAssessments, type OfflineAssessment } from '@/lib/offlineStore';
import {
  listClientAssessments,
  type ClientAssessment,
} from "@/features/assessments/api";

/**
 * Hook para carregar e revalidar avaliações físicas de um cliente.
 * Falls back to IndexedDB when offline.
 */
export function useClientAssessments(clientId: number | null) {
  const enabled = typeof clientId === "number" && clientId > 0;

  // Offline fetcher - get assessments from IndexedDB
  const offlineFetcher = async () => {
    if (!enabled || !clientId) return [] as ClientAssessment[];
    const offlineAssessments = await getOfflineAssessments(clientId);
    // Transform to ClientAssessment format
    return offlineAssessments.map((a: OfflineAssessment) => ({
      id: a.id,
      clientId: a.clientId,
      providerId: a.providerId,
      assessmentDate: a.assessmentDate,
      weightKg: a.weightKg,
      heightCm: a.heightCm,
      bodyFatPct: a.bodyFatPct,
      bmi: a.bmi,
      chestCm: a.chestCm,
      waistCm: a.waistCm,
      hipCm: a.hipCm,
      thighCm: a.thighCm,
      armCm: a.armCm,
      notes: a.notes,
      createdAt: a.createdAt,
      updatedAt: a.createdAt,
    })) as ClientAssessment[];
  };

  const result = useOfflineAwareData<ClientAssessment[]>({
    key: enabled ? [`/api/clients/${clientId}/assessments`] : ['assessments-disabled'],
    fetcher: () => {
      if (!enabled) return Promise.resolve([] as ClientAssessment[]);
      return listClientAssessments(clientId!);
    },
    offlineFetcher,
    defaultValue: [],
    swrOptions: {
      revalidateOnFocus: true,
    },
  });

  return {
    assessments: result.data,
    hasData: result.hasData,
    isLoading: result.loading,
    error: result.error,
    mutate: result.refresh,
    isOffline: result.isOffline,
    isStale: result.isStale,
  };
}

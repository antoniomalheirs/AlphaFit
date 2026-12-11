// src/features/assessments/useMyAssessments.ts
"use client";

import { useOfflineAwareData } from '@/hooks/useOfflineAwareData';
import { getMyOfflineAssessments } from '@/lib/offlineStore';
import { listMyAssessments, type ClientAssessment } from "@/features/assessments/api";

/**
 * Hook for CLIENT users to fetch their own assessments.
 * Calls the /api/my-assessments endpoint which filters by authUserId server-side.
 * Falls back to IndexedDB when offline.
 */

/**
 * Hook for CLIENT users to fetch their own assessments.
 * Calls the /api/my-assessments endpoint which filters by authUserId server-side.
 * Falls back to IndexedDB when offline.
 */
export function useMyAssessments() {
    // Offline fetcher - get assessments from IndexedDB for current CLIENT user
    const offlineFetcher = async (): Promise<ClientAssessment[]> => {
        const offlineAssessments = await getMyOfflineAssessments();
        // Transform to ClientAssessment format, using createdAt as updatedAt fallback
        return offlineAssessments.map(a => ({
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
            updatedAt: a.createdAt, // Use createdAt as fallback for updatedAt
        }));
    };

    const result = useOfflineAwareData<ClientAssessment[]>({
        key: ['my-assessments'],
        fetcher: async () => {
            return listMyAssessments();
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

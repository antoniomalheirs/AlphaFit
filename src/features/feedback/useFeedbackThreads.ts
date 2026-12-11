import { useOfflineAwareData } from '@/hooks/useOfflineAwareData';
import { getOfflineFeedbackThreads, type OfflineFeedbackThread } from '@/lib/offlineStore';
import { listFeedbackThreads, type FeedbackThread } from "@/features/feedback/api";

type UseFeedbackThreadsResult = {
  threads: FeedbackThread[];
  hasData: boolean;
  loading: boolean;
  error: unknown;
  isOffline: boolean;
  isStale: boolean;
  refresh: () => Promise<FeedbackThread[] | undefined>;
  isPolling: boolean;
};

/**
 * Hook para listar threads de feedback com polling automático.
 * Atualiza a cada 5 segundos para real-time na inbox.
 * Falls back to IndexedDB when offline.
 */
export function useFeedbackThreads(): UseFeedbackThreadsResult {
  // Offline fetcher - get threads from IndexedDB
  const offlineFetcher = async () => {
    const offlineThreads = await getOfflineFeedbackThreads();
    // Transform to FeedbackThread format with stored client/task/message info
    return offlineThreads.map((t: OfflineFeedbackThread) => ({
      id: t.id,
      clientId: t.clientId,
      trainerId: t.providerId,
      clientTaskId: t.clientTaskId,
      // Reconstruct client object from stored data
      client: t.clientName ? {
        id: t.clientId,
        name: t.clientName,
        authUser: t.clientAvatarUrl ? { image: t.clientAvatarUrl } : null,
      } : null,
      // Reconstruct clientTask object from stored data
      clientTask: t.taskTitle ? {
        id: t.clientTaskId ?? 0,
        title: t.taskTitle,
      } : null,
      // Reconstruct messages array from stored last message
      messages: t.lastMessageContent ? [{
        id: 0,
        content: t.lastMessageContent,
        createdAt: t.lastMessageCreatedAt ?? new Date().toISOString(),
        isFromClient: t.lastMessageIsFromClient ?? false,
        author: null,
      }] : [],
    })) as FeedbackThread[];
  };

  const result = useOfflineAwareData<FeedbackThread[]>({
    key: ['feedback-threads'],
    fetcher: listFeedbackThreads,
    offlineFetcher,
    defaultValue: [],
    swrOptions: {
      // Polling moderado a cada 15s apenas quando aba está visível e online
      refreshInterval: 15000,
      refreshWhenHidden: false,
      refreshWhenOffline: false,
      revalidateOnFocus: true,
      dedupingInterval: 5000,
      keepPreviousData: true,
    },
  });

  return {
    threads: result.data,
    hasData: result.hasData,
    loading: result.loading,
    error: result.error,
    isOffline: result.isOffline,
    isStale: result.isStale,
    refresh: result.refresh,
    isPolling: result.loading && !result.error,
  };
}


import useSWR from "swr";
import { useState, useEffect } from "react";
import { getThreadById } from "@/features/feedback/api";
import type { FeedbackThread, FeedbackMessage } from "@/features/feedback/api";
import { useOnlineStatus } from "@/hooks/useOffline";
import { getOfflineFeedbackMessages } from "@/lib/offlineStore";

type UseFeedbackThreadResult = {
  thread: FeedbackThread | null;
  loading: boolean;
  error: unknown;
  refresh: () => Promise<FeedbackThread | undefined>;
  isPolling: boolean;
  lastUpdated: Date | null;
  isOffline: boolean;
};

/**
 * Hook para buscar uma thread de feedback com polling automático para real-time.
 * Atualiza automaticamente a cada 3 segundos quando ativo.
 * Quando offline, carrega mensagens cacheadas do IndexedDB.
 */
export function useFeedbackThread(
  threadId: number | null,
  options?: { enablePolling?: boolean }
): UseFeedbackThreadResult {
  const isOnline = useOnlineStatus();
  const shouldFetch = !!threadId && isOnline;
  const enablePolling = options?.enablePolling ?? true;
  const [offlineState, setOfflineState] = useState<{
    threadId: number;
    messages: FeedbackMessage[];
  } | null>(null);

  // Load offline messages when offline
  useEffect(() => {
    if (isOnline || !threadId) return;
    let active = true;

    (async () => {
      try {
        const cached = await getOfflineFeedbackMessages(threadId);
        if (!active) return;
        const messages: FeedbackMessage[] = (cached ?? []).map(m => ({
          id: m.id,
          content: m.content,
          createdAt: m.createdAt,
          isFromClient: m.isFromClient,
          author: m.authorName ? { id: "", name: m.authorName } : null,
        }));
        setOfflineState({ threadId, messages });
      } catch (e) {
        console.warn('[useFeedbackThread] Error loading offline messages:', e);
        if (active) setOfflineState({ threadId, messages: [] });
      }
    })();

    return () => {
      active = false;
    };
  }, [isOnline, threadId]);

  const offlineMessages = !isOnline && threadId && offlineState?.threadId === threadId
    ? offlineState.messages
    : [];
  const loadingOffline = !isOnline && !!threadId && offlineState?.threadId !== threadId;

  const { data, error, isLoading, mutate, isValidating } = useSWR(
    shouldFetch ? ["feedback-thread", threadId] : null,
    () => getThreadById(threadId!),
    {
      // Polling moderado a cada 3s apenas quando aba está visível e online
      refreshInterval: enablePolling && isOnline ? 3000 : 0,
      refreshWhenHidden: false,
      refreshWhenOffline: false,
      // Revalidar quando a janela ganha foco
      revalidateOnFocus: isOnline,
      // Evitar requisições duplicadas muito próximas
      dedupingInterval: 1500,
      // Manter dados anteriores enquanto revalida
      keepPreviousData: true,
    }
  );

  // If offline and we have cached messages, create a pseudo-thread
  const offlineThread: FeedbackThread | null = (!isOnline && offlineMessages.length > 0 && threadId) ? {
    id: threadId,
    clientId: 0,
    trainerId: "",
    clientTaskId: null,
    messages: offlineMessages,
  } : null;

  return {
    thread: data ?? offlineThread,
    loading: isLoading || loadingOffline,
    error,
    refresh: () => mutate(),
    isPolling: isValidating && !isLoading && isOnline,
    lastUpdated: data ? new Date() : null,
    isOffline: !isOnline,
  };
}

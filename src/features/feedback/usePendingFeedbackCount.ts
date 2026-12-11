import useSWR from "swr";
import { apiGet } from "@/lib/apiClient";

type BadgeResponse = {
  count: number;
};

/**
 * Conta conversas cuja última mensagem aguarda resposta do usuário atual.
 * Atualiza em segundo plano e revalida ao voltar para a aba.
 */
export function usePendingFeedbackCount() {
  const { data, error, isLoading } = useSWR<BadgeResponse>(
    "feedback-pending-count",
    () => apiGet<BadgeResponse>("/api/feedback/badge"),
    {
      refreshInterval: 30000,
      refreshWhenHidden: false,
      refreshWhenOffline: false,
      revalidateOnFocus: true,
      dedupingInterval: 10000,
    }
  );

  return {
    count: data?.count ?? 0,
    loading: isLoading,
    error,
  };
}

export function getPendingFeedbackCountLabel(count: number) {
  return count === 1
    ? "1 conversa aguardando sua resposta"
    : `${count} conversas aguardando sua resposta`;
}

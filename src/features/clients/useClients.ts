import { listClients } from "@/features/clients/api";
import type { ListClientsParams } from "@/features/clients/api";
import type { ClientWithStats as Client } from "@/features/clients/types";
import { useOfflineAwareData } from "@/hooks/useOfflineAwareData";
import { getOfflineClients, type OfflineClient } from "@/lib/offlineStore";

type UseClientsParams = ListClientsParams;

type UseClientsResult = {
  clients: Client[];
  hasData: boolean;
  loading: boolean;
  error: unknown;
  isOffline: boolean;
  isStale: boolean;
  refresh: () => Promise<Client[] | undefined>;
};

/**
 * Hook para buscar clientes com fallback offline.
 * Quando online: busca da API
 * Quando offline: retorna dados do IndexedDB
 */
export function useClients(params: UseClientsParams = {}): UseClientsResult {
  const key = [
    "clients",
    params.q ?? "",
    params.limit ?? null,
    params.skip ?? 0,
    params.activeOnly ?? false,
    params.noStats ?? false,
    params.statsMode ?? "full",
  ] as const;

  // Transformar OfflineClient para Client (formato simplificado para offline)
  const transformOfflineToClient = (offlineClients: OfflineClient[]): Client[] => {
    return offlineClients.map(oc => ({
      id: oc.id,
      name: oc.name,
      email: oc.email,
      phone: oc.phone,
      notes: oc.notes,
      avatarUrl: oc.avatarUrl,
      active: oc.active,
      ownerId: oc.ownerId,
      createdAt: new Date(oc.syncedAt).toISOString(),
      updatedAt: new Date(oc.syncedAt).toISOString(),
      // Task stats não disponíveis offline
      taskStats: undefined,
    })) as Client[];
  };

  const { data, hasData, loading, error, isOffline, isStale, refresh } = useOfflineAwareData<Client[], OfflineClient[]>({
    key,
    fetcher: () => listClients(params),
    offlineFetcher: getOfflineClients,
    defaultValue: [],
    transformOffline: transformOfflineToClient,
  });

  // Aplica filtros client-side (para manter compatibilidade com params.q e params.limit)
  let filteredClients = data;

  if (params.q) {
    const q = params.q.toLowerCase();
    filteredClients = filteredClients.filter(c =>
      c.name.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.phone?.includes(q)
    );
  }

  if (params.limit && filteredClients.length > params.limit) {
    filteredClients = filteredClients.slice(0, params.limit);
  }

  if (params.activeOnly) {
    filteredClients = filteredClients.filter(client => client.active);
  }

  return {
    clients: filteredClients,
    hasData,
    loading,
    error,
    isOffline,
    isStale,
    refresh,
  };
}


// src/features/clients/api.ts
import { apiGet, apiPost, apiPut, apiDelete, apiPatch } from "@/lib/apiClient";
import type { Client, CreateClientInput, UpdateClientInput } from "./types";
import type { SingleResponse, ListResponse } from "@/types/api";

// FIX: Exportando o tipo de parâmetros para ser consumido pelo hook useClients
export type ListClientsParams = {
  q?: string;
  limit?: number;
  skip?: number;
  activeOnly?: boolean;
  noStats?: boolean; // <--- NOVO: Flag para pular cálculo de stats
  statsMode?: "full" | "counts";
};

export type ProviderClientTaskStats = {
  totalClients: number;
  activeClients: number;
  totalTasks: number;
  pendingTasks: number;
  completedTasks: number;
};

export async function getProviderClientTaskStats(): Promise<ProviderClientTaskStats> {
  return apiGet<ProviderClientTaskStats>("/api/dashboard/provider-stats");
}

const CLIENTS_PAGE_SIZE = 100;

async function fetchClientsPage(params: ListClientsParams | undefined, skip?: number, limit?: number): Promise<Client[]> {
  const url = new URL("/api/clients", window.location.origin);
  if (params?.q) url.searchParams.set("q", params.q);
  if (typeof limit === "number") url.searchParams.set("limit", String(limit));
  else if (params?.limit) url.searchParams.set("limit", String(params.limit));
  if (typeof skip === "number" && skip > 0) url.searchParams.set("skip", String(skip));
  else if (params?.skip) url.searchParams.set("skip", String(params.skip));
  if (params?.activeOnly) url.searchParams.set("activeOnly", "true");
  if (!params?.noStats) url.searchParams.set("withStats", "true");
  if (params?.statsMode) url.searchParams.set("statsMode", params.statsMode);

  const data = await apiGet<ListResponse<Client>>(url.toString());
  if ("items" in data && Array.isArray(data.items)) return data.items;
  return Array.isArray(data) ? data : [];
}

export async function listClients(params?: ListClientsParams): Promise<Client[]> {
  const requestedLimit = params?.limit;
  if (!requestedLimit || requestedLimit <= CLIENTS_PAGE_SIZE) {
    return fetchClientsPage(params);
  }

  const clients: Client[] = [];
  const initialSkip = params?.skip ?? 0;
  while (clients.length < requestedLimit) {
    const pageLimit = Math.min(CLIENTS_PAGE_SIZE, requestedLimit - clients.length);
    const page = await fetchClientsPage(params, initialSkip + clients.length, pageLimit);
    clients.push(...page);
    if (page.length < pageLimit) break;
  }
  return clients;
}

export async function getClient(id: number): Promise<Client> {
  const res = await apiGet<SingleResponse<Client>>(`/api/clients/${id}`);
  return "item" in res ? res.item : res;
}

export async function createClient(payload: CreateClientInput): Promise<Client> {
  const res = await apiPost<SingleResponse<Client>>("/api/clients", payload);
  return "item" in res ? res.item : res;
}

export async function updateClient(
  id: number,
  payload: UpdateClientInput
): Promise<Client> {
  const res = await apiPut<SingleResponse<Client>>(`/api/clients/${id}`, payload);
  return "item" in res ? res.item : res;
}

export async function updateClientActive(id: number, active: boolean): Promise<Client> {
  const res = await apiPatch<SingleResponse<Client>>(`/api/clients/${id}`, { active });
  return "item" in res ? res.item : res;
}

export async function deleteClient(id: number): Promise<void> {
  await apiDelete(`/api/clients/${id}`);
}

export async function sendClientLogin(id: number): Promise<{ ok: boolean; sentTo?: string }> {
  return apiPost(`/api/clients/${id}/send-login`, {});
}

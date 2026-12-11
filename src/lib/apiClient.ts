// Definição do tipo de erro customizado
export type ApiError = Error & {
  status?: number;
  data?: unknown;
};

// Helper para parsear o erro e LOGAR detalhes (apenas em dev)
async function parseError(response: Response): Promise<ApiError> {
  const err = new Error(`Request failed with status ${response.status}`) as ApiError;
  err.status = response.status;
  try {
    const data = await response.json();
    err.data = data;

    // MELHORIA: Logar apenas em ambiente de desenvolvimento para não vazar info em produção
    if (process.env.NODE_ENV === "development" && response.status >= 400) {
      console.error(`[API Error ${response.status}]`, data);
    }
  } catch {
    // Se não for JSON, tenta pegar texto
    const text = await response.text().catch(() => null);

    if (process.env.NODE_ENV === "development" && text) {
      console.error(`[API Error ${response.status}]`, text);
    }
  }
  return err;
}

async function request<T>(
  endpoint: string,
  config: RequestInit = {}
): Promise<T> {
  const headers = {
    "Content-Type": "application/json",
    ...config.headers,
  };

  const res = await fetch(endpoint, { ...config, headers });

  if (!res.ok) {
    throw await parseError(res);
  }

  // Tenta parsear JSON, se falhar (vazio), retorna undefined/void
  const text = await res.text();
  const parsed = (text ? JSON.parse(text) : undefined) as Record<string, unknown> | undefined;

  // ✅ Padronização Alphit: httpResponses retorna { ok: true, data, requestId? }
  // Para o front, quase sempre queremos apenas o `data`.
  if (parsed && typeof parsed === "object") {
    if (parsed.ok === true && "data" in parsed) {
      return parsed.data as T;
    }
    // Se por algum motivo vier ok:false com status 2xx, trate como erro.
    if (parsed.ok === false && parsed.error) {
      const apiErrObj = parsed.error as { message?: string };
      const err = new Error(
        apiErrObj?.message ?? `Request failed with status ${res.status}`
      ) as ApiError;
      err.status = res.status;
      err.data = parsed;
      throw err;
    }
  }

  // Fallback: comportamento antigo (retorna o JSON completo)
  return parsed as T;
}

export async function apiGet<T>(url: string): Promise<T> {
  // SWR handles deduplication, no need for cache-busting
  return request<T>(url, { method: "GET" });
}

export async function apiPost<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function apiPut<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function apiPatch<T>(url: string, body: unknown): Promise<T> {
  return request<T>(url, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export async function apiDelete<T>(url: string): Promise<T> {
  return request<T>(url, { method: "DELETE" });
}
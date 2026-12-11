"use client";

import { useMemo, useState } from "react";
import type { ClientBase } from "@/features/clients/types";

export function useClientSearch(clients: ClientBase[]) {
  const [query, setQuery] = useState("");

  const filteredClients = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return clients;

    return clients.filter((client) =>
      [client.name, client.email, client.phone]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(normalizedQuery))
    );
  }, [clients, query]);

  return { query, setQuery, filteredClients };
}

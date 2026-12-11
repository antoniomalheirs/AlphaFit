// src/features/tasks/components/ClientSelectorGrid.tsx
"use client";

import { useMemo } from "react";
import { Dumbbell } from "lucide-react";
import { useClients } from "@/features/clients/useClients";
import type { ClientBase as Client } from "@/features/clients/types";
import { useClientTasksContext } from "./ClientTasksTabsController";
import ClientSelectionCard from "@/features/clients/components/ClientSelectionCard";
import ClientSearchInput from "@/features/clients/components/ClientSearchInput";
import { useClientSearch } from "@/features/clients/useClientSearch";
import StaleDataNotice from "@/components/StaleDataNotice";
import ClientResultsCount from "@/features/clients/components/ClientResultsCount";
import ClientSelectorLoadingState from "@/features/clients/components/ClientSelectorLoadingState";
import ClientListErrorState from "@/features/clients/components/ClientListErrorState";
import NoClientsEmptyState from "@/features/clients/components/NoClientsEmptyState";
import ClientSearchEmptyState from "@/features/clients/components/ClientSearchEmptyState";

export default function ClientSelectorGrid() {
    const { setSelectedClient } = useClientTasksContext();
    const { clients: fetchedClients, hasData, loading, error, isStale, refresh } = useClients({ activeOnly: true, noStats: true });

    // Cast to correct type and filter to arrays only
    const clients = useMemo(() => {
        return Array.isArray(fetchedClients) ? fetchedClients as unknown as Client[] : [];
    }, [fetchedClients]);

    const { query: searchQuery, setQuery: setSearchQuery, filteredClients } = useClientSearch(clients);

    const handleSelectClient = (client: Client) => {
        setSelectedClient(client);
    };

    if (loading) {
        return <ClientSelectorLoadingState />;
    }

    if (error && !hasData) {
        return <ClientListErrorState onRetry={() => void refresh()} />;
    }

    if (clients.length === 0) {
        return (
            <NoClientsEmptyState description="Cadastre um aluno para começar a organizar os treinos." />
        );
    }

    return (
        <div className="space-y-6">
            {/* Offline Indicator */}
            {isStale && <StaleDataNotice />}

            {/* Search Input */}
            <ClientSearchInput value={searchQuery} onChange={setSearchQuery} />

            {/* Results Count */}
            <ClientResultsCount count={filteredClients.length} total={clients.length} />

            {/* Clients Grid */}
            {filteredClients.length === 0 ? (
                <ClientSearchEmptyState onClear={() => setSearchQuery("")} className="py-12" />
            ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredClients.map((client, index) => (
                        <ClientSelectionCard
                            key={client.id}
                            client={client}
                            actionLabel="Ver treinos"
                            ActionIcon={Dumbbell}
                            onSelect={handleSelectClient}
                            index={index}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

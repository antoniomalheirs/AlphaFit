// src/features/analytics/components/ClientSelectorForHeatmap.tsx
"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { Flame, ChevronRight } from "lucide-react";
import { useClients } from "@/features/clients/useClients";
import { useHeatmapContext } from "./HeatmapTabsController";
import { ClientAvatar } from "@/components/ui/ClientAvatar";
import type { ClientBase as Client } from "@/features/clients/types";
import ClientSearchInput from "@/features/clients/components/ClientSearchInput";
import { useClientSearch } from "@/features/clients/useClientSearch";
import StaleDataNotice from "@/components/StaleDataNotice";
import ClientResultsCount from "@/features/clients/components/ClientResultsCount";
import ClientSelectorLoadingState from "@/features/clients/components/ClientSelectorLoadingState";
import ClientListErrorState from "@/features/clients/components/ClientListErrorState";
import NoClientsEmptyState from "@/features/clients/components/NoClientsEmptyState";
import ClientSearchEmptyState from "@/features/clients/components/ClientSearchEmptyState";

export default function ClientSelectorForHeatmap() {
    const { setSelectedClient } = useHeatmapContext();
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
            <NoClientsEmptyState
                description="Cadastre um aluno para visualizar o heatmap de treino."
                className="py-12 sm:py-16"
            />
        );
    }

    return (
        <div className="space-y-4 sm:space-y-6">
            {/* Offline Indicator */}
            {isStale && <StaleDataNotice />}

            {/* Search */}
            <ClientSearchInput value={searchQuery} onChange={setSearchQuery} />

            <ClientResultsCount count={filteredClients.length} total={clients.length} />

            {/* Clients Grid */}
            {filteredClients.length === 0 ? (
                <ClientSearchEmptyState
                    onClear={() => setSearchQuery("")}
                    className="py-12 sm:py-16"
                />
            ) : (
                <div className="grid gap-3 sm:gap-4 grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredClients.map((client, index) => (
                        <motion.button
                            key={client.id}
                            type="button"
                            onClick={() => handleSelectClient(client)}
                            aria-label={`Ver relatório de treino de ${client.name}`}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.03, duration: 0.2 }}
                            className="group relative flex min-h-36 flex-col items-start gap-2 sm:gap-3 rounded-xl sm:rounded-2xl border border-border-subtle bg-surface p-3 sm:p-5 text-left shadow-sm transition-all duration-200 hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                        >
                            {/* Avatar */}
                            <div className="flex w-full items-start justify-between">
                                <ClientAvatar
                                    name={client.name}
                                    avatarUrl={client.avatarUrl}
                                    size="10"
                                />
                                <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground/50 transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                            </div>

                            {/* Info */}
                            <div className="space-y-0.5 sm:space-y-1 w-full">
                                <h3 className="text-sm sm:text-base font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                                    {client.name}
                                </h3>
                                <p className="text-xs sm:text-sm text-muted-foreground line-clamp-1">
                                    {client.email || client.phone || "Sem contato"}
                                </p>
                            </div>

                            {/* Action hint - hidden on small mobile */}
                            <div className="hidden sm:flex items-center gap-2 text-xs text-rose-500/70 group-hover:text-rose-500 transition">
                                <Flame className="h-3.5 w-3.5" />
                                <span>Ver heatmap</span>
                            </div>
                        </motion.button>
                    ))}
                </div>
            )}
        </div>
    );
}

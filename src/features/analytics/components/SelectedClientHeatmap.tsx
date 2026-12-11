// src/features/analytics/components/SelectedClientHeatmap.tsx
"use client";

import { useHeatmapContext } from "./HeatmapTabsController";
import ClientHeatmapViewer from "./ClientHeatmapViewer";
import ClientSelectionEmptyState from "@/features/clients/components/ClientSelectionEmptyState";

export default function SelectedClientHeatmap() {
    const { selectedClient } = useHeatmapContext();

    if (!selectedClient) {
        return (
            <ClientSelectionEmptyState
                description="Selecione um aluno na lista para visualizar o heatmap muscular."
                className="py-12 sm:py-16"
            />
        );
    }

    return (
        <ClientHeatmapViewer
            clientId={selectedClient.id}
            clientName={selectedClient.name}
        />
    );
}

// src/features/clients/components/ClientsNew.tsx
"use client";

import ClientsTabsController from "./ClientsTabsController";
import ClientGrid from "./ClientGrid";
import ClientFormPanel from "./ClientFormPanel";

/**
 * New tab-based layout for clients management.
 * Replaces the old ClientsClient component with a cleaner UX.
 */
export default function ClientsNew() {
    return (
        <ClientsTabsController
            allClientsContent={<ClientGrid />}
            newClientContent={<ClientFormPanel />}
        />
    );
}

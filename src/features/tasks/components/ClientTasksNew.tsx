// src/features/tasks/components/ClientTasksNew.tsx
"use client";

import ClientTasksTabsController from "./ClientTasksTabsController";
import ClientSelectorGrid from "./ClientSelectorGrid";
import TaskCardGrid from "./TaskCardGrid";
import TaskFormPanel from "./TaskFormPanel";

/**
 * New tab-based layout for client tasks management.
 * Replaces the old ClientTasksManager component with a cleaner UX.
 */
export default function ClientTasksNew() {
    return (
        <ClientTasksTabsController
            clientsContent={<ClientSelectorGrid />}
            tasksContent={<TaskCardGrid />}
            newTaskContent={<TaskFormPanel />}
        />
    );
}

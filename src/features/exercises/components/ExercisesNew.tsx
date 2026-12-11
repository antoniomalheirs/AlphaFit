// src/features/exercises/components/ExercisesNew.tsx
"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import ExercisesTabsController from "./ExercisesTabsController";
import ExercisesLibrary from "./ExercisesLibrary";
import ExercisesStats from "./ExercisesStats";
import ExerciseFormPanel from "./ExerciseFormPanel";
import type { ExerciseTemplate } from "@/features/exercises/api";
import type { Role } from "@/features/auth/roles";

type Props = {
    initialTemplates: ExerciseTemplate[];
    role: Role;
};

/**
 * New tab-based layout for exercises management.
 * Replaces the old single-component structure.
 */
const ExerciseEditDrawer = dynamic(() => import("./ExerciseEditDrawer"), { ssr: false });

export default function ExercisesNew({ initialTemplates, role }: Props) {
    const [templates, setTemplates] = useState<ExerciseTemplate[]>(initialTemplates);
    const [editingTemplate, setEditingTemplate] = useState<ExerciseTemplate | null>(null);
    const [activeTab, setActiveTab] = useState<"library" | "stats" | "new">("library");

    const isAdmin = role === "ADMIN";

    const handleSaved = (saved: ExerciseTemplate) => {
        setTemplates((prev) => {
            const exists = prev.find((t) => t.id === saved.id);
            if (exists) {
                return prev.map((t) => (t.id === saved.id ? saved : t));
            }
            return [...prev, saved].sort((a, b) => a.name.localeCompare(b.name));
        });
        setEditingTemplate(null);
    };

    const handleDelete = (id: number) => {
        setTemplates((prev) => prev.filter((t) => t.id !== id));
    };

    const handleEdit = (template: ExerciseTemplate) => {
        setEditingTemplate(template);
        // Do not switch tab, just open drawer (implied by editingTemplate !== null)
    };

    return (
        <>
            <ExercisesTabsController
                activeTab={activeTab}
                onTabChange={setActiveTab}
                libraryContent={
                    <ExercisesLibrary
                        templates={templates}
                        isAdmin={isAdmin}
                        onEdit={handleEdit}
                        onDelete={handleDelete}
                        onCreate={() => setActiveTab("new")}
                    />
                }
                statsContent={<ExercisesStats templates={templates} />}
                newContent={
                    <ExerciseFormPanel
                        isAdmin={isAdmin}
                        editingTemplate={null} // New tab is always for NEW
                        onSaved={handleSaved}
                        onCancel={() => setActiveTab("library")}
                    />
                }
            />

            <ExerciseEditDrawer
                open={!!editingTemplate}
                onClose={() => setEditingTemplate(null)}
                template={editingTemplate}
                isAdmin={isAdmin}
                onSaved={handleSaved}
            />
        </>
    );
}

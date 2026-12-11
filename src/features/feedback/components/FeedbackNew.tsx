// src/features/feedback/components/FeedbackNew.tsx
"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import FeedbackTabsController from "./FeedbackTabsController";
import FeedbackInbox from "./FeedbackInbox";
import FeedbackChatPanel from "./FeedbackChatPanel";
import type { FeedbackThread } from "@/features/feedback/api";
import type { Role } from "@/features/auth/roles";

// Lazy load feedback forms - they contain complex form logic
const NewFeedbackForm = dynamic(
    () => import("./NewFeedbackForm"),
    {
        loading: () => (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        ),
        ssr: false,
    }
);

const NewClientFeedbackForm = dynamic(
    () => import("./NewClientFeedbackForm"),
    {
        loading: () => (
            <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
        ),
        ssr: false,
    }
);

type Props = {
    initialThread?: FeedbackThread | null;
    role?: Role;
};

/**
 * New tab-based layout for feedback management.
 * Replaces the old page structure with a cleaner UX.
 * Shows different "New" form based on user role.
 */
export default function FeedbackNew({ initialThread = null, role = "PROVIDER" }: Props) {
    // CLIENT sees their tasks and can start chat with trainer
    // PROVIDER sees their clients and can start chat with any client's task
    const newContent = role === "CLIENT"
        ? <NewClientFeedbackForm />
        : <NewFeedbackForm />;

    return (
        <FeedbackTabsController
            initialThread={initialThread}
            inboxContent={<FeedbackInbox />}
            chatContent={<FeedbackChatPanel />}
            newContent={newContent}
            role={role}
        />
    );
}

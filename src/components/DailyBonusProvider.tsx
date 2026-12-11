// src/components/DailyBonusProvider.tsx
// Client component to show daily bonus modal on login

"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { apiGet } from "@/lib/apiClient";

// Lazy load the modal for better performance
const DailyBonusModal = dynamic(
    () => import("@/components/DailyBonusModal").then(mod => ({ default: mod.DailyBonusModal })),
    { ssr: false }
);

type DailyBonusStatus = {
    canClaim: boolean;
};

export function DailyBonusProvider() {
    const [showModal, setShowModal] = useState(false);
    const [checked, setChecked] = useState(false);

    useEffect(() => {
        async function checkBonus() {
            try {
                console.log("[DailyBonusProvider] Checking bonus status...");
                const data = await apiGet<DailyBonusStatus>("/api/me/daily-bonus");
                console.log("[DailyBonusProvider] canClaim:", data.canClaim);

                if (data.canClaim) {
                    setShowModal(true);
                }
            } catch (error) {
                console.error("[DailyBonusProvider] Check failed:", error);
            } finally {
                setChecked(true);
            }
        }

        // Small delay to let the page render first
        const timer = setTimeout(checkBonus, 2000);
        return () => clearTimeout(timer);
    }, []);

    // Don't render anything until we've checked
    if (!checked) {
        return null;
    }

    // Only show modal if canClaim is true
    if (!showModal) {
        return null;
    }

    return (
        <DailyBonusModal
            onClose={() => setShowModal(false)}
            onClaimed={() => {
                // Modal stays open to show success, user closes manually
            }}
        />
    );
}

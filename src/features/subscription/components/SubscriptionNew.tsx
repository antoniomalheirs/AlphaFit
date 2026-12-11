// src/features/subscription/components/SubscriptionNew.tsx
"use client";

import SubscriptionTabsController from "./SubscriptionTabsController";
import SubscriptionPlans from "./SubscriptionPlans";
import SubscriptionHistory from "./SubscriptionHistory";
import SubscriptionFAQ from "./SubscriptionFAQ";

type Props = {
    isPro: boolean;
    stripePriceId: string | null;
    proPriceDisplay: { priceLabel: string; periodLabel: string } | null;
};

/**
 * New tab-based layout for subscription management.
 * Replaces the old monolithic structure with organized tabs.
 */
export default function SubscriptionNew({ isPro, stripePriceId, proPriceDisplay }: Props) {
    return (
        <SubscriptionTabsController
            isPro={isPro}
            plansContent={
                <SubscriptionPlans
                    stripePriceId={stripePriceId}
                    proPriceDisplay={proPriceDisplay}
                />
            }
            historyContent={<SubscriptionHistory />}
            faqContent={<SubscriptionFAQ />}
        />
    );
}

// src/features/analytics/components/HeatmapNew.tsx
"use client";

import type { DayKey } from "@/lib/schemas";
import type { MuscleGroup } from "@/lib/muscleTypes";
import HeatmapTabsController from "./HeatmapTabsController";
import HeatmapOverview from "./HeatmapOverview";
import HeatmapBodyView from "./HeatmapBodyView";
import HeatmapStatsTable from "./HeatmapStatsTable";
import HeatmapRangeSelector from "./HeatmapRangeSelector";
import ClientSelectorForHeatmap from "./ClientSelectorForHeatmap";
import SelectedClientHeatmap from "./SelectedClientHeatmap";

type DailyTotals = {
    day: DayKey;
    planned: number;
    completed: number;
    percent: number;
};

type Totals = {
    tasks: number;
    exercises: number;
    planned: number;
    completed: number;
};

type MuscleVolume = {
    completed: number;
    planned: number;
    percent: number;
};

type Props = {
    dailyTotals: DailyTotals;
    totals: Totals;
    volumes: Record<MuscleGroup, MuscleVolume>;
    maxCompleted: number;
    empty: boolean;
    range: number;
    scopeLabel: string;
    subjectName?: string | null;
    /** Se true, mostra a tab de "Por Cliente" para providers */
    showClientsTab?: boolean;
};

/**
 * New tab-based layout for heatmap/reports page.
 * Replaces the old monolithic server component with a cleaner UX.
 */
export default function HeatmapNew({
    dailyTotals,
    totals,
    volumes,
    maxCompleted,
    empty,
    range,
    scopeLabel,
    subjectName,
    showClientsTab = false,
}: Props) {
    const totalPercent = totals.planned
        ? Math.round((totals.completed / totals.planned) * 100)
        : 0;

    return (
        <HeatmapTabsController
            rangeSelector={<HeatmapRangeSelector currentRange={range} />}
            showClientsTab={showClientsTab}
            overviewContent={
                <HeatmapOverview
                    dailyTotals={dailyTotals}
                    totals={totals}
                    totalPercent={totalPercent}
                    scopeLabel={scopeLabel}
                    subjectName={subjectName}
                    range={range}
                />
            }
            bodyMapContent={
                <HeatmapBodyView
                    volumes={volumes}
                    maxCompleted={maxCompleted}
                    empty={empty}
                />
            }
            statsContent={
                <HeatmapStatsTable
                    volumes={volumes}
                    totals={totals}
                    totalPercent={totalPercent}
                    range={range}
                />
            }
            clientsContent={<ClientSelectorForHeatmap />}
            clientHeatmapContent={<SelectedClientHeatmap />}
        />
    );
}

// src/features/analytics/components/HeatmapRangeSelector.tsx
"use client";

import Link from "next/link";

type Props = {
    currentRange: number;
};

const RANGE_OPTIONS = [7, 30, 90, 365];

function formatRangeLabel(range: number) {
    if (range === 7) return "7 dias";
    if (range === 30) return "30 dias";
    if (range === 90) return "90 dias";
    return "1 ano";
}

export default function HeatmapRangeSelector({ currentRange }: Props) {
    return (
        <div role="group" aria-label="Período do relatório" className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-surface p-1">
            {RANGE_OPTIONS.map((option) => (
                <Link
                    key={option}
                    href={`/heatmap?range=${option}`}
                    aria-current={option === currentRange ? "page" : undefined}
                    className={`inline-flex min-h-11 items-center rounded-lg px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${option === currentRange
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                        }`}
                >
                    {formatRangeLabel(option)}
                </Link>
            ))}
        </div>
    );
}

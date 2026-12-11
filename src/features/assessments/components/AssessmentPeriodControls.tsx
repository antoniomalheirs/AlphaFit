"use client";

export type AssessmentHistoryRange = "all" | "30" | "60" | "90";

const PERIODS: AssessmentHistoryRange[] = ["all", "30", "60", "90"];

export function AssessmentPeriodFilter({
    value,
    onChange,
    resultCount,
}: {
    value: AssessmentHistoryRange;
    onChange: (range: AssessmentHistoryRange) => void;
    resultCount: number;
}) {
    return (
        <div className="flex flex-wrap items-center gap-3">
            <div role="group" aria-label="Filtrar avaliações por período" className="flex items-center gap-1 rounded-xl border border-border-subtle bg-surface p-1">
                {PERIODS.map((period) => (
                    <button
                        key={period}
                        type="button"
                        onClick={() => onChange(period)}
                        aria-pressed={value === period}
                        aria-label={period === "all" ? "Todo o histórico" : `Últimos ${period} dias`}
                        className={`min-h-11 rounded-lg px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${value === period
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-surface-muted"
                            }`}
                    >
                        {period === "all" ? "Todas" : `${period}d`}
                    </button>
                ))}
            </div>

            {resultCount > 0 && (
                <span role="status" aria-live="polite" className="ml-auto text-sm text-muted-foreground">
                    {resultCount} avaliaç{resultCount === 1 ? "ão" : "ões"}
                </span>
            )}
        </div>
    );
}

export function AssessmentPeriodEmptyState({ onViewAll }: { onViewAll: () => void }) {
    return (
        <div className="rounded-2xl border border-dashed border-border-subtle bg-surface-muted/30 p-6 text-center">
            <p className="text-sm text-muted-foreground">Nenhuma avaliação neste período.</p>
            <button
                type="button"
                onClick={onViewAll}
                className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-border-subtle px-4 py-2 text-sm font-medium text-foreground transition hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
                Ver todo o histórico
            </button>
        </div>
    );
}

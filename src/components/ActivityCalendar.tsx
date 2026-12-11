// src/components/ActivityCalendar.tsx
// GitHub-style activity calendar heatmap

"use client";

import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { useMemo, useState } from "react";

type ActivityDay = {
    date: string;
    workoutCount: number;
    trainingTypes?: string[];
};

type ActivityCalendarProps = {
    activityDays: ActivityDay[];
    className?: string;
};

// Get intensity level (0-4) based on workout count
function getIntensity(count: number): number {
    if (count === 0) return 0;
    if (count === 1) return 1;
    if (count === 2) return 2;
    if (count === 3) return 3;
    return 4;
}

// Generate dates for the last N weeks
function generateDateGrid(weeks: number = 12): Date[][] {
    const grid: Date[][] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Start from the most recent Sunday
    const startDay = new Date(today);
    startDay.setDate(today.getDate() - today.getDay() - (weeks - 1) * 7);

    for (let week = 0; week < weeks; week++) {
        const weekDays: Date[] = [];
        for (let day = 0; day < 7; day++) {
            const date = new Date(startDay);
            date.setDate(startDay.getDate() + week * 7 + day);
            weekDays.push(date);
        }
        grid.push(weekDays);
    }

    return grid;
}

const DAY_NAMES = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const MONTH_NAMES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function toLocalDateKey(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function ActivityCalendar({ activityDays, className }: ActivityCalendarProps) {
    const [hoveredDay, setHoveredDay] = useState<string | null>(null);

    // Create a map for quick lookup
    const activityMap = useMemo(() => {
        const map = new Map<string, ActivityDay>();
        for (const day of activityDays) {
            map.set(day.date, day);
        }
        return map;
    }, [activityDays]);

    // Generate grid for last 12 weeks
    const grid = useMemo(() => generateDateGrid(12), []);

    // Get month labels
    const monthLabels = useMemo(() => {
        const labels: { month: string; colStart: number }[] = [];
        let lastMonth = -1;

        for (let weekIdx = 0; weekIdx < grid.length; weekIdx++) {
            const firstDayOfWeek = grid[weekIdx][0];
            const month = firstDayOfWeek.getMonth();

            if (month !== lastMonth) {
                labels.push({
                    month: MONTH_NAMES[month],
                    colStart: weekIdx,
                });
                lastMonth = month;
            }
        }

        return labels;
    }, [grid]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Intensity colors (matching GitHub style)
    const intensityColors = [
        "bg-surface-muted",           // 0 - no activity
        "bg-emerald-500/30",          // 1 - light
        "bg-emerald-500/50",          // 2 - medium
        "bg-emerald-500/70",          // 3 - high
        "bg-emerald-500",             // 4 - very high
    ];

    return (
        <motion.div
            className={cn("rounded-2xl border border-border-subtle bg-surface p-4", className)}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
        >
            <h3 className="font-semibold text-foreground mb-4 flex items-center gap-2">
                📅 Atividade Recente
            </h3>

            <div className="overflow-x-auto">
                {/* Month labels */}
                <div className="flex gap-1 mb-1 pl-8 text-xs text-muted-foreground">
                    {monthLabels.map((label, idx) => (
                        <div
                            key={idx}
                            className="text-center"
                            style={{
                                marginLeft: idx === 0 ? 0 : `${(label.colStart - (monthLabels[idx - 1]?.colStart ?? 0) - 1) * 14}px`,
                            }}
                        >
                            {label.month}
                        </div>
                    ))}
                </div>

                <div className="flex gap-1">
                    {/* Day labels */}
                    <div className="flex flex-col gap-1 text-xs text-muted-foreground pr-1">
                        {DAY_NAMES.map((name, idx) => (
                            <div key={idx} className="h-3 leading-3 text-right">
                                {idx % 2 === 1 ? name : ""}
                            </div>
                        ))}
                    </div>

                    {/* Grid */}
                    <div role="group" aria-label="Atividade de treino nas últimas 12 semanas" className="flex gap-1">
                        {grid.map((week, weekIdx) => (
                            <div
                                key={weekIdx}
                                role="group"
                                aria-label={`Semana de ${week[0].toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}`}
                                className="flex flex-col gap-1"
                            >
                                {week.map((date, dayIdx) => {
                                    const dateKey = toLocalDateKey(date);
                                    const activity = activityMap.get(dateKey);
                                    const intensity = getIntensity(activity?.workoutCount ?? 0);
                                    const isFuture = date > today;
                                    const isToday = date.getTime() === today.getTime();
                                    const workoutCount = activity?.workoutCount ?? 0;
                                    const workoutSummary = `${workoutCount} ${workoutCount === 1 ? "treino" : "treinos"}`;
                                    const accessibleDate = date.toLocaleDateString("pt-BR", {
                                        weekday: "long",
                                        day: "numeric",
                                        month: "long",
                                        year: "numeric",
                                    });

                                    return (
                                        <button
                                            type="button"
                                            key={dayIdx}
                                            disabled={isFuture}
                                            aria-hidden={isFuture || undefined}
                                            aria-current={isToday ? "date" : undefined}
                                            aria-label={isFuture ? undefined : `${accessibleDate}: ${workoutSummary}${isToday ? ", hoje" : ""}`}
                                            className={cn(
                                                "h-7 w-7 rounded-sm transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground sm:h-4 sm:w-4",
                                                isFuture ? "cursor-default bg-transparent disabled:pointer-events-none" : intensityColors[intensity],
                                                isToday && "ring-1 ring-primary ring-offset-1 ring-offset-surface",
                                                hoveredDay === dateKey && "ring-2 ring-foreground/50"
                                            )}
                                            onMouseEnter={() => setHoveredDay(dateKey)}
                                            onMouseLeave={() => setHoveredDay(null)}
                                            onFocus={() => setHoveredDay(dateKey)}
                                            onBlur={() => setHoveredDay(null)}
                                            onClick={() => setHoveredDay(dateKey)}
                                            title={
                                                isFuture
                                                    ? ""
                                                    : `${accessibleDate}: ${workoutSummary}`
                                            }
                                        />
                                    );
                                })}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Legend */}
                <div className="flex items-center justify-end gap-2 mt-3 text-xs text-muted-foreground">
                    <span>Menos</span>
                    {intensityColors.map((color, idx) => (
                        <div key={idx} className={cn("w-3 h-3 rounded-sm", color)} />
                    ))}
                    <span>Mais</span>
                </div>
            </div>

            {/* Tooltip for hovered day */}
            {hoveredDay && (
                <div role="status" aria-live="polite" className="mt-3 rounded-lg bg-surface-muted p-3 text-sm">
                    <div className="font-medium">
                        {new Date(`${hoveredDay}T00:00:00`).toLocaleDateString("pt-BR", {
                            weekday: "long",
                            day: "numeric",
                            month: "long",
                        })}
                    </div>
                    <div className="text-muted-foreground">
                        {activityMap.get(hoveredDay)?.workoutCount ?? 0} {activityMap.get(hoveredDay)?.workoutCount === 1 ? "treino" : "treinos"}
                    </div>
                </div>
            )}
        </motion.div>
    );
}

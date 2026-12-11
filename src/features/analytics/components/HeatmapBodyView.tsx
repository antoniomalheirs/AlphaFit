// src/features/analytics/components/HeatmapBodyView.tsx
"use client";

import { motion } from "framer-motion";
import { BarChart3 } from "lucide-react";
import type { MuscleGroup } from "@/lib/muscleTypes";
import { MUSCLE_DISPLAY } from "@/features/analytics/heatmapUtils";
import {
    BACK_PATH_SEGMENTS,
    FRONT_PATH_SEGMENTS,
    getHeatColor,
    type HeatmapPathSegment,
} from "@/features/analytics/heatmapSegments";

type Props = {
    volumes: Record<MuscleGroup, { completed: number; planned: number; percent: number }>;
    maxCompleted: number;
    empty: boolean;
};

const BASE_SPRITE_CLASS =
    "pointer-events-none select-none opacity-80 filter grayscale contrast-75 dark:opacity-100 dark:grayscale-0 dark:contrast-100";

function getSegmentMaxVolume(
    segments: HeatmapPathSegment[],
    volumes: Record<MuscleGroup, { completed: number }>
) {
    const muscles = new Set<MuscleGroup>();
    segments.forEach((segment) => segment.muscles.forEach((muscle) => muscles.add(muscle)));

    const completedVolumes = Array.from(muscles)
        .map((muscle) => volumes[muscle]?.completed ?? 0)
        .filter((value) => value > 0);

    return completedVolumes.length ? Math.max(...completedVolumes) : 0;
}

function HeatmapFigure({
    title,
    volumes,
    maxCompleted,
    maxViewCompleted,
    viewBoxWidth,
    viewBoxHeight,
    pathSegments,
    pathSpriteHref,
    baseSpriteHref,
}: {
    title: string;
    volumes: Record<MuscleGroup, { completed: number }>;
    maxCompleted: number;
    maxViewCompleted?: number;
    viewBoxWidth: number;
    viewBoxHeight: number;
    pathSegments: HeatmapPathSegment[];
    pathSpriteHref: string;
    baseSpriteHref: string;
}) {
    const accessibleMuscleSummary = Array.from(new Set(pathSegments.flatMap((segment) => segment.muscles)))
        .map((muscle) => {
            const completed = volumes[muscle]?.completed ?? 0;
            if (completed <= 0) return null;
            const label = MUSCLE_DISPLAY.find((item) => item.muscle === muscle)?.label ?? muscle;
            return `${label}: ${completed.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} séries`;
        })
        .filter((item): item is string => item !== null);
    const figureId = title.toLowerCase();

    return (
        <div className="flex flex-col items-center gap-2 sm:gap-4 rounded-xl sm:rounded-2xl border border-border-subtle bg-surface p-3 sm:p-5 h-full">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-foreground">
                <div className="h-1.5 w-1.5 sm:h-2 sm:w-2 rounded-full bg-primary" />
                <span>{title}</span>
            </div>

            <div className="relative w-full aspect-[423/689]">
                <svg
                    role="img"
                    aria-labelledby={`heatmap-${figureId}-title heatmap-${figureId}-description`}
                    viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}
                    className="absolute inset-0 w-full h-full"
                    preserveAspectRatio="xMidYMid meet"
                >
                    <title id={`heatmap-${figureId}-title`}>Mapa corporal {title.toLowerCase()}</title>
                    <desc id={`heatmap-${figureId}-description`}>
                        {accessibleMuscleSummary.length > 0
                            ? `Séries concluídas por grupo muscular: ${accessibleMuscleSummary.join("; ")}.`
                            : "Nenhuma série concluída neste mapa para o período selecionado."}
                    </desc>
                    <use
                        href={baseSpriteHref}
                        x={0}
                        y={0}
                        width={viewBoxWidth}
                        height={viewBoxHeight}
                        className={BASE_SPRITE_CLASS}
                    />
                    {pathSegments.map((segment) => {
                        const segmentScore = segment.muscles.reduce((acc, muscle) => {
                            const muscleVolume = volumes[muscle]?.completed ?? 0;
                            return acc + muscleVolume;
                        }, 0);
                        if (segmentScore <= 0) return null;

                        const normalized =
                            (maxViewCompleted ?? maxCompleted) > 0
                                ? segmentScore / (maxViewCompleted ?? maxCompleted)
                                : 0;
                        const fill = getHeatColor(normalized);
                        const href = `${pathSpriteHref}#${segment.id}`;

                        return (
                            <use
                                key={segment.id}
                                href={href}
                                x={0}
                                y={0}
                                fill={fill}
                                stroke="#be123c"
                                strokeWidth={0.6}
                                opacity={0.92}
                                style={{ mixBlendMode: "multiply" }}
                            />
                        );
                    })}
                </svg>
            </div>
        </div>
    );
}

export default function HeatmapBodyView({ volumes, maxCompleted, empty }: Props) {
    const frontMaxCompleted = getSegmentMaxVolume(FRONT_PATH_SEGMENTS, volumes);
    const backMaxCompleted = getSegmentMaxVolume(BACK_PATH_SEGMENTS, volumes);

    // Top 8 muscles for the HITS chart
    const sortedMuscles = Object.entries(volumes)
        .sort((a, b) => b[1].completed - a[1].completed)
        .slice(0, 8);

    return (
        <div className="space-y-6">
            {/* Legend */}
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 rounded-xl border border-border-subtle bg-surface p-3 sm:p-4">
                <span className="text-xs sm:text-sm font-medium text-foreground w-full sm:w-auto text-center">Volume relativo:</span>
                <span className="w-full text-center text-[11px] text-muted-foreground sm:order-last sm:w-auto">
                    Comparado ao maior volume concluído neste mapa.
                </span>
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full" style={{ background: "#be123c" }} />
                    <span className="text-xs text-muted-foreground">Muito alto (90–100%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full" style={{ background: "#f43f5e" }} />
                    <span className="text-xs text-muted-foreground">Alto (70–89%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full" style={{ background: "#fb7185" }} />
                    <span className="text-xs text-muted-foreground">Médio-alto (45–69%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full" style={{ background: "#fecdd3" }} />
                    <span className="text-xs text-muted-foreground">Médio (25–44%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full" style={{ background: "#ffe4e6" }} />
                    <span className="text-xs text-muted-foreground">Baixo (1–24%)</span>
                </div>
                <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 sm:h-3 sm:w-3 rounded-full" style={{ background: "#f8fafc" }} />
                    <span className="text-xs text-muted-foreground">Sem séries</span>
                </div>
            </div>

            {/* Body Maps */}
            <div className="grid gap-6 lg:grid-cols-[1.2fr,1fr]">
                {/* Mobile: 2 columns to show front/back side by side */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.1 }}
                    >
                        <HeatmapFigure
                            title="Frontal"
                            volumes={volumes}
                            maxCompleted={maxCompleted}
                            maxViewCompleted={frontMaxCompleted}
                            viewBoxWidth={423}
                            viewBoxHeight={689}
                            pathSegments={FRONT_PATH_SEGMENTS}
                            pathSpriteHref="/heatmap-front-lines.svg"
                            baseSpriteHref="/heatmap-front-lines.svg#MainViewFront_2"
                        />
                    </motion.div>
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2 }}
                    >
                        <HeatmapFigure
                            title="Posterior"
                            volumes={volumes}
                            maxCompleted={maxCompleted}
                            maxViewCompleted={backMaxCompleted}
                            viewBoxWidth={424}
                            viewBoxHeight={688}
                            pathSegments={BACK_PATH_SEGMENTS}
                            pathSpriteHref="/heatmap-back-lines.svg"
                            baseSpriteHref="/heatmap-back-lines.svg#MainViewBack_2"
                        />
                    </motion.div>
                </div>

                {/* HITS Chart */}
                <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    className="rounded-2xl border border-border-subtle bg-surface p-4 sm:p-6"
                >
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground mb-4">
                        <BarChart3 className="h-4 w-4 text-primary" />
                        Músculos mais trabalhados
                    </div>

                    {!empty ? (
                        <div className="space-y-3">
                            {sortedMuscles.map(([muscle, value]) => {
                                const percent = maxCompleted
                                    ? Math.round((value.completed / maxCompleted) * 100)
                                    : 0;
                                const meta = MUSCLE_DISPLAY.find((m) => m.muscle === muscle);

                                return (
                                    <div key={muscle} className="space-y-1.5">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="flex items-center gap-2 font-medium text-foreground">
                                                <span className="h-2 w-2 rounded-full bg-primary" />
                                                {meta?.label ?? muscle}
                                            </span>
                                            <span className="text-muted-foreground">{value.completed.toFixed(1)} séries</span>
                                        </div>
                                        <div
                                            className="h-2.5 w-full rounded-full bg-border-subtle/60 overflow-hidden"
                                            role="progressbar"
                                            aria-label={`Volume de séries concluídas para ${meta?.label ?? muscle}`}
                                            aria-valuemin={0}
                                            aria-valuemax={100}
                                            aria-valuenow={Math.max(0, Math.min(100, percent))}
                                            aria-valuetext={`${value.completed.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} séries`}
                                        >
                                            <motion.div
                                                initial={{ width: 0 }}
                                                animate={{ width: `${percent}%` }}
                                                transition={{ delay: 0.4, duration: 0.5 }}
                                                className="h-full rounded-full bg-gradient-to-r from-primary via-primary to-rose-500"
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div role="status" className="py-8 text-center text-sm text-muted-foreground">
                            Nenhuma série concluída no período.
                        </div>
                    )}

                    <div className="mt-4 rounded-xl bg-surface-muted/50 p-3 text-xs text-muted-foreground">
                        <p className="font-medium text-foreground mb-1">Como calculamos</p>
                        <p>
                            Contamos séries concluídas por exercício. Músculos secundários recebem 50% do volume.
                        </p>
                    </div>
                </motion.div>
            </div>
        </div>
    );
}

// mobile/src/lib/heatmapSegments.ts
// Heatmap segment configuration for dynamic muscle coloring

export type MuscleGroup =
    | 'OMBRO'
    | 'PEITO'
    | 'BRACOS'
    | 'COSTAS'
    | 'CORE'
    | 'PERNAS'
    | 'GLUTEOS';

export type HeatmapPathSegment = {
    id: string;
    muscles: MuscleGroup[];
    // Weight for each muscle (1.0 = primary target, 0.5 = secondary)
    // If not specified, first muscle is 1.0, rest are 0.5
    weights?: number[];
};

/**
 * Returns color based on intensity (0-1)
 * Matches web implementation colors
 * More aggressive gradient to show differences between primary/secondary
 */
export function getHeatColor(intensity: number, emptyColor: string = '#1e293b'): string {
    if (intensity <= 0) return emptyColor; // No activity
    if (intensity < 0.15) return '#ffe4e6'; // Very light pink (barely worked)
    if (intensity < 0.30) return '#fecdd3'; // Light pink
    if (intensity < 0.50) return '#fb7185'; // Medium pink
    if (intensity < 0.75) return '#f43f5e'; // Pink/rose
    if (intensity < 0.90) return '#e11d48'; // Dark rose
    return '#be123c'; // Strongest (dark magenta-rose)
}

// Front view path segments (matching SVG element IDs)
// Primary muscle gets 100%, secondary muscles get 50%
export const FRONT_PATH_SEGMENTS: HeatmapPathSegment[] = [
    { id: 'TrapezioL', muscles: ['OMBRO'] },
    { id: 'TrapezioR', muscles: ['OMBRO'] },
    { id: 'DOmbroL', muscles: ['OMBRO'] },
    { id: 'DOmbroR', muscles: ['OMBRO'] },
    { id: 'DOmbroRR', muscles: ['OMBRO'] },
    { id: 'DOmbroLL', muscles: ['OMBRO'] },
    { id: 'PeitoL', muscles: ['PEITO'] },
    { id: 'PeitoR', muscles: ['PEITO'] },
    { id: 'BicepsL', muscles: ['BRACOS'] },
    { id: 'BicepsR', muscles: ['BRACOS'] },
    { id: 'BicepsLL', muscles: ['BRACOS'] },
    { id: 'BicepsRR', muscles: ['BRACOS'] },
    { id: 'AnteBracoL', muscles: ['BRACOS'] },
    { id: 'AnteBracoR', muscles: ['BRACOS'] },
    { id: 'AnteBracoLL', muscles: ['BRACOS'] },
    { id: 'AnteBracoRR', muscles: ['BRACOS'] },
    { id: 'DorsalL', muscles: ['COSTAS'] },
    { id: 'DorsalR', muscles: ['COSTAS'] },
    { id: 'AbdomenL', muscles: ['CORE'] },
    { id: 'AbdomenR', muscles: ['CORE'] },
    { id: 'AbdomenLL', muscles: ['CORE'] },
    { id: 'AbdomenRR', muscles: ['CORE'] },
    { id: 'AbdomenLLL', muscles: ['CORE'] },
    { id: 'AbdomenRRR', muscles: ['CORE'] },
    { id: 'AbdomenLLLL', muscles: ['CORE'] },
    { id: 'AbdomenRRRR', muscles: ['CORE'] },
    { id: 'ObliqL', muscles: ['CORE'] },
    { id: 'ObliqLL', muscles: ['CORE'] },
    { id: 'ObliqR', muscles: ['CORE'] },
    { id: 'ObliqRR', muscles: ['CORE'] },
    { id: 'QuadL', muscles: ['PERNAS'] },
    { id: 'QuadR', muscles: ['PERNAS'] },
    { id: 'QuadLL', muscles: ['PERNAS'] },
    { id: 'QuadRR', muscles: ['PERNAS'] },
    { id: 'QuadLLL', muscles: ['PERNAS'] },
    { id: 'QuadRRR', muscles: ['PERNAS'] },
    { id: 'QuadLLLL', muscles: ['PERNAS'] },
    { id: 'QuadRRRR', muscles: ['PERNAS'] },
    { id: 'PantL', muscles: ['PERNAS'] },
    { id: 'PantLL', muscles: ['PERNAS'] },
    { id: 'PantR', muscles: ['PERNAS'] },
    { id: 'PantRR', muscles: ['PERNAS'] },
];

// Back view path segments (matching SVG element IDs)
export const BACK_PATH_SEGMENTS: HeatmapPathSegment[] = [
    { id: 'DorsalL', muscles: ['COSTAS'] },
    { id: 'DorsalLL', muscles: ['COSTAS'] },
    { id: 'DorsalLLL', muscles: ['COSTAS'] },
    { id: 'DorsalLLLL', muscles: ['COSTAS'] },
    { id: 'DorsalLLLLL', muscles: ['COSTAS'] },
    { id: 'DorsalRRRR', muscles: ['COSTAS'] },
    { id: 'DorsalR', muscles: ['COSTAS'] },
    { id: 'DorsalRR', muscles: ['COSTAS'] },
    { id: 'DorsalRRR', muscles: ['COSTAS'] },
    { id: 'DorsalRRRRR', muscles: ['COSTAS'] },
    { id: 'DOmbroL', muscles: ['OMBRO'] },
    { id: 'DOmbroR', muscles: ['OMBRO'] },
    { id: 'TricepsL', muscles: ['BRACOS'] },
    { id: 'TricepsLL', muscles: ['BRACOS'] },
    { id: 'TricepsLLL', muscles: ['BRACOS'] },
    { id: 'TricepsR', muscles: ['BRACOS'] },
    { id: 'TricepsRR', muscles: ['BRACOS'] },
    { id: 'TricepsRRR', muscles: ['BRACOS'] },
    { id: 'AnteBracoL', muscles: ['BRACOS'] },
    { id: 'AnteBracoLL', muscles: ['BRACOS'] },
    { id: 'AnteBracoLLL', muscles: ['BRACOS'] },
    { id: 'AnteBracoR', muscles: ['BRACOS'] },
    { id: 'AnteBracoRR', muscles: ['BRACOS'] },
    { id: 'AnteBracoRRR', muscles: ['BRACOS'] },
    { id: 'PosteriorL', muscles: ['PERNAS'] },
    { id: 'PosteriorLL', muscles: ['PERNAS'] },
    { id: 'PosteriorR', muscles: ['PERNAS'] },
    { id: 'PosteriorRR', muscles: ['PERNAS'] },
    { id: 'GluteoL', muscles: ['GLUTEOS'] },
    { id: 'GluteoR', muscles: ['GLUTEOS'] },
    { id: 'PantL', muscles: ['PERNAS'] },
    { id: 'PantLL', muscles: ['PERNAS'] },
    { id: 'PantR', muscles: ['PERNAS'] },
    { id: 'PantRR', muscles: ['PERNAS'] },
];

/**
 * Calculate the maximum volume for a set of segments
 */
export function getSegmentMaxVolume(
    segments: HeatmapPathSegment[],
    volumes: Record<string, { completed: number }>
): number {
    const muscles = new Set<MuscleGroup>();
    segments.forEach((segment) => segment.muscles.forEach((muscle) => muscles.add(muscle)));

    const completedVolumes = Array.from(muscles)
        .map((muscle) => volumes[muscle]?.completed ?? 0)
        .filter((value) => value > 0);

    return completedVolumes.length ? Math.max(...completedVolumes) : 0;
}

/**
 * Build a map of segment ID to fill color based on volumes
 * Secondary muscles (index > 0 in muscles array) get 50% weight
 */
export function buildSegmentColorMap(
    segments: HeatmapPathSegment[],
    volumes: Record<string, { completed: number }>,
    maxCompleted: number,
    emptyColor: string = '#1e293b'
): Record<string, string> {
    const colorMap: Record<string, string> = {};

    const viewMaxCompleted = getSegmentMaxVolume(segments, volumes);

    segments.forEach((segment) => {
        // Calculate weighted score: first muscle = 100%, rest = 50%
        const segmentScore = segment.muscles.reduce((acc, muscle, index) => {
            const muscleVolume = volumes[muscle]?.completed ?? 0;
            // Use weights if provided, otherwise first = 1.0, rest = 0.5
            const weight = segment.weights?.[index] ?? (index === 0 ? 1.0 : 0.5);
            return acc + (muscleVolume * weight);
        }, 0);

        if (segmentScore > 0) {
            const effectiveMax = viewMaxCompleted > 0 ? viewMaxCompleted : maxCompleted;
            const normalized = effectiveMax > 0 ? segmentScore / effectiveMax : 0;
            colorMap[segment.id] = getHeatColor(normalized, emptyColor);
        }
    });

    return colorMap;
}

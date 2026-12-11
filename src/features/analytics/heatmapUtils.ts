// src/features/analytics/heatmapUtils.ts
// Client-safe exports for heatmap components
// Does NOT import any server-side code (Prisma, fs, etc.)

import {
    MUSCLE_GROUPS,
    MUSCLE_LABELS,
    type MuscleGroup,
} from "@/lib/muscleTypes";
import { TRAINING_TYPE_LABELS } from "@/lib/trainingTypes";

/**
 * Display metadata for each muscle group.
 * This is client-safe and can be imported in client components.
 */
export const MUSCLE_DISPLAY = MUSCLE_GROUPS.map((muscle) => ({
    muscle,
    label: MUSCLE_LABELS[muscle],
    trainingLabel: TRAINING_TYPE_LABELS[muscle as keyof typeof TRAINING_TYPE_LABELS] ?? MUSCLE_LABELS[muscle],
}));

export type { MuscleGroup };
